// Consultation du journal d'audit (F-55, É-20 V38) : lecture seule, aucune route d'écriture ni de suppression
// (É-20 critère 4). Le périmètre « examens » (RE, habilitations.yaml) limite la lecture aux objets des examens.
import { Controller, Get, HttpCode, Post, Query, Req } from '@nestjs/common';
import { PaginationSchema, z } from '@fseg/contrats';
import type { Prisma } from '../generated/prisma/client.js';
import type { RequeteAuthentifiee } from '../auth/garde-acces.js';
import { corps } from '../commun/validation.js';
import { erreurs } from '../commun/erreurs.js';
import { Droit } from '../comptes/droits.js';
import { HabilitationsService } from '../comptes/habilitations.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService, type ResultatVerification } from './audit.service.js';

// Objets du périmètre « examens » : ce qui touche aux sessions, épreuves, copies, notes, résultats et jury.
const OBJETS_EXAMENS = [
  'Session',
  'Epreuve',
  'Copie',
  'NoteExamen',
  'NoteTd',
  'ExecutionCalcul',
  'Resultat',
  'DecisionJury',
  'Requete',
];

const FiltreJournalSchema = PaginationSchema.extend({
  du: z.coerce.date().optional(),
  au: z.coerce.date().optional(),
  utilisateur: z.string().optional(),
  action: z.string().optional(),
  objet: z.string().optional(),
  objetId: z.string().optional(),
  // Historique d'un compte (É-20, point 10.3-a) : ses lignes (objet Utilisateur) et celles de ses affectations de
  // profils (objet AffectationRole : validation ou refus du Doyen, avec leur motif).
  compte: z.string().uuid().optional(),
});
type FiltreJournal = z.infer<typeof FiltreJournalSchema>;

@Controller()
export class JournalController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly habilitations: HabilitationsService,
  ) {}

  @Get('journal')
  @Droit('F-55', 'L')
  async lister(@Query(corps(FiltreJournalSchema)) f: FiltreJournal, @Req() req: RequeteAuthentifiee) {
    const perimetres = this.habilitations.perimetres(req.contexte?.profils ?? [], 'F-55', 'L');
    const compte: Prisma.JournalAuditWhereInput = f.compte
      ? {
          OR: [
            { objet: 'Utilisateur', objetId: f.compte },
            {
              objet: 'AffectationRole',
              objetId: {
                in: (
                  await this.prisma.client.affectationRole.findMany({
                    where: { utilisateurId: f.compte },
                    select: { id: true },
                  })
                ).map((a) => a.id),
              },
            },
          ],
        }
      : {};
    const where: Prisma.JournalAuditWhereInput = {
      ...compte,
      ...(f.du || f.au ? { date: { ...(f.du ? { gte: f.du } : {}), ...(f.au ? { lte: f.au } : {}) } } : {}),
      ...(f.utilisateur ? { utilisateurId: f.utilisateur } : {}),
      ...(f.action ? { action: f.action } : {}),
      ...(f.objetId ? { objetId: f.objetId } : {}),
      objet: perimetres === null ? f.objet : { in: OBJETS_EXAMENS.filter((o) => !f.objet || o === f.objet) },
    };
    const [total, lignes] = await Promise.all([
      this.prisma.client.journalAudit.count({ where }),
      this.prisma.client.journalAudit.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: (f.page - 1) * f.taille,
        take: f.taille,
      }),
    ]);
    return {
      elements: lignes.map((l) => ({ ...l, id: l.id.toString() })),
      total,
      page: f.page,
      taille: f.taille,
    };
  }

  // Recalcule la chaîne des empreintes (DA-20) : une modification faite directement en base est signalée.
  @Post('audit/verification')
  @Droit('F-55', 'L')
  @HttpCode(200)
  verifier(@Req() req: RequeteAuthentifiee): Promise<ResultatVerification> {
    // Recalcul de toute la chaîne (coûteux, révèle l'intégrité de tout le journal) : réservé aux lecteurs du journal
    // complet ; un périmètre (RE : examens) ne suffit pas (audit des accès du 18/12/2026).
    if (this.habilitations.perimetres(req.contexte?.profils ?? [], 'F-55', 'L') !== null)
      throw erreurs.droitInsuffisant({ fonction: 'F-55', niveau: 'L', perimetre: 'complet' });
    return this.audit.verifierChaine();
  }
}
