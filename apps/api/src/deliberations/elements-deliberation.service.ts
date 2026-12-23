// Éléments de délibération signés (W-07 étape 4, RG-10) : le secrétaire du jury (F-34 E) dépose une seule fois, sur
// une session délibérée, la référence et le PDF signé par le jury. Le fichier est rangé dans le stockage protégé
// (nommé par la session, jamais par un nom), son empreinte SHA-256 est enregistrée et journalisée dans la même
// transaction (invariant 2) ; un dépôt existant n'est jamais remplacé (invariant 1).
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Inject, Injectable } from '@nestjs/common';
import type { DepotElementsDeliberation, ElementsDeliberation } from '@fseg/contrats';
import { AuditService } from '../audit/audit.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { ErreurApi, erreurs } from '../commun/erreurs.js';
import { CONFIG, type Config } from '../config/config.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SessionsService } from '../sessions/sessions.service.js';
import { estPdf } from './jurys.service.js';

const TAILLE_MAX_PDF = 20 * 1024 * 1024;

@Injectable()
export class ElementsDeliberationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly sessions: SessionsService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  // État de la session vérifié d'abord (409 ETAT_SESSION_INVALIDE), puis le dépôt existant et le fichier.
  async deposer(
    sessionId: string,
    d: DepotElementsDeliberation,
    fichier: { buffer: Buffer } | undefined,
  ): Promise<ElementsDeliberation> {
    await this.prisma.client.$transaction(
      async (tx) => {
        const s = await this.sessions.ouvrir(tx, sessionId, 'DEPOSER_ELEMENTS_SIGNES', { exclusif: true });
        if (s.elementsDeliberationChemin)
          throw new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.deliberation.elementsDejaDeposes' });
        if (!fichier?.buffer.length) throw erreurs.regleMetier('erreurs.jurys.pdfAbsent', undefined, 'fichier');
        if (!estPdf(fichier.buffer) || fichier.buffer.length > TAILLE_MAX_PDF)
          throw erreurs.regleMetier('erreurs.jurys.pdfInvalide', undefined, 'fichier');
        const empreinte = createHash('sha256').update(fichier.buffer).digest('hex');
        const dossier = join(this.config.CHEMIN_STOCKAGE, 'deliberations');
        await mkdir(dossier, { recursive: true });
        const chemin = join(dossier, `${s.id}-${randomUUID()}.pdf`);
        await writeFile(chemin, fichier.buffer, { mode: 0o600 });
        const n = await tx.session.updateMany({
          where: { id: s.id, elementsDeliberationChemin: null },
          data: {
            referenceElementsDeliberation: d.reference,
            elementsDeliberationChemin: chemin,
            elementsDeliberationEmpreinte: empreinte,
            elementsDeliberationDeposeLe: new Date(),
            elementsDeliberationDeposeParId: contexteCourant()!.utilisateurId!,
          },
        });
        if (n.count === 0)
          throw new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.deliberation.elementsDejaDeposes' });
        await this.audit.ecrire(tx, {
          action: 'ELEMENTS_DELIBERATION_DEPOSES',
          objet: 'Session',
          objetId: s.id,
          nouvelleValeur: { reference: d.reference, empreinte },
        });
      },
      { maxWait: 10_000, timeout: 60_000 },
    );
    return (await this.lire(sessionId))!;
  }

  // GET /sessions/{id}/elements-deliberation : null tant que rien n'est déposé.
  async lire(sessionId: string): Promise<ElementsDeliberation | null> {
    const s = await this.prisma.client.session.findUnique({ where: { id: sessionId } });
    if (!s) throw erreurs.introuvable({ objet: 'Session' });
    if (!s.referenceElementsDeliberation) return null;
    const auteur = s.elementsDeliberationDeposeParId
      ? await this.prisma.client.utilisateur.findUnique({ where: { id: s.elementsDeliberationDeposeParId } })
      : null;
    return {
      reference: s.referenceElementsDeliberation,
      deposePar: auteur ? `${auteur.prenoms} ${auteur.nom}`.trim() : null,
      deposeLe: s.elementsDeliberationDeposeLe?.toISOString() ?? null,
      empreinte: s.elementsDeliberationEmpreinte,
    };
  }

  async fichier(sessionId: string): Promise<Buffer> {
    const s = await this.prisma.client.session.findUnique({ where: { id: sessionId } });
    if (!s?.elementsDeliberationChemin) throw erreurs.introuvable({ objet: 'Session' });
    try {
      return await readFile(s.elementsDeliberationChemin);
    } catch (e) {
      throw new ErreurApi(500, 'ERREUR_INTERNE', { cle: 'erreurs.editions.fichierAbsent', details: String(e) });
    }
  }
}
