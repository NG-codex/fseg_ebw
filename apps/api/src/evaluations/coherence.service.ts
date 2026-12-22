// Cohérence des effectifs d'une épreuve (RG-58 ; É-10, É-12). Lecture seule : rien n'est écrit ni journalisé.
//  - GET /epreuves/{id}/coherence et GET /sessions/{id}/coherence (F-28 L) : les cinq effectifs, les quatre contrôles
//    et la suite à donner aux copies sans étudiant. Aucune identité (schéma strict CoherenceEpreuveSchema) : ces
//    réponses sont servies à tout lecteur de l'épreuve, opérateur des notes compris (invariant 3).
//  - GET /epreuves/{id}/sans-en-tete (F-20 L) : identité des inscrits attendus sans en-tête rattaché, jamais de
//    numéro d'anonymat. Refusée avant la levée d'anonymat à qui a saisi des notes de l'épreuve (séparation RG-39,
//    RG-50) : sur une épreuve à très peu de copies, savoir qui n'a pas d'en-tête désigne ceux qui en ont un.
// Le rattachement d'une copie reste celui d'É-10 : POST /copies/{id}/rattacher (F-20 V, motif, quatre yeux).
import { Injectable } from '@nestjs/common';
import {
  CoherenceEpreuveSchema,
  EtudiantSansEnTeteSchema,
  type CoherenceEpreuve,
  type EtudiantSansEnTete,
} from '@fseg/contrats';
import type { Epreuve, Session } from '../generated/prisma/client.js';
import { contexteCourant } from '../commun/contexte.js';
import { ErreurApi, erreurs } from '../commun/erreurs.js';
import { AutorisationsService } from '../inscriptions/autorisations.service.js';
import { libelleFormation } from '../parcours/programme.regles.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { inscritsAttendus } from './attendus.regles.js';
import { controlerEffectifs, identifier, type EffectifsEpreuve } from './coherence.regles.js';
import { aSaisiDesNotes } from './copies.regles.js';

interface Releve {
  vue: CoherenceEpreuve;
  sansEnTete: string[]; // inscriptions attendues sans en-tête rattaché
  autorises: Set<string>; // inscriptions attendues autorisées à composer
}

@Injectable()
export class CoherenceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly autorisations: AutorisationsService,
  ) {}

  async deSession(sessionId: string): Promise<CoherenceEpreuve[]> {
    const session = await this.prisma.client.session.findUnique({
      where: { id: sessionId },
      include: { epreuves: { orderBy: { codeMatiere: 'asc' } } },
    });
    if (!session) throw erreurs.introuvable({ objet: 'Session' });
    return (await this.relever(session, session.epreuves)).map((r) => r.vue);
  }

  async deEpreuve(epreuveId: string): Promise<CoherenceEpreuve> {
    const { session, ...epreuve } = await this.lire(epreuveId);
    return (await this.relever(session, [epreuve]))[0]!.vue;
  }

  async sansEnTete(epreuveId: string): Promise<EtudiantSansEnTete[]> {
    const { session, ...epreuve } = await this.lire(epreuveId);
    const moi = contexteCourant()!.utilisateurId!;
    if (!epreuve.anonymatLeve && (await aSaisiDesNotes(this.prisma.client, epreuve.id, moi)))
      throw new ErreurApi(403, 'SEPARATION_ANONYMAT');
    const releve = (await this.relever(session, [epreuve]))[0]!;
    const inscriptions = await this.prisma.client.inscription.findMany({
      where: { id: { in: releve.sansEnTete } },
      include: { etudiant: true, formation: { include: { niveau: true, filiere: true, specialite: true } } },
      orderBy: [{ etudiant: { noms: 'asc' } }, { etudiant: { prenoms: 'asc' } }, { etudiant: { matricule: 'asc' } }],
    });
    return EtudiantSansEnTeteSchema.array().parse(
      inscriptions.map((i) => ({
        inscriptionId: i.id,
        matricule: i.etudiant.matricule,
        noms: i.etudiant.noms,
        prenoms: i.etudiant.prenoms,
        formation: libelleFormation(i.formation),
        autorise: releve.autorises.has(i.id),
      })),
    );
  }

  private async lire(epreuveId: string) {
    const e = await this.prisma.client.epreuve.findUnique({ where: { id: epreuveId }, include: { session: true } });
    if (!e) throw erreurs.introuvable({ objet: 'Epreuve' });
    return e;
  }

  // Relevé des épreuves d'une même session, en quatre lectures quel que soit leur nombre : inscrits attendus,
  // autorisations à composer (mêmes règles et mêmes seuils qu'É-08, à la date de la consultation), copies.
  private async relever(s: Session, epreuves: Epreuve[]): Promise<Releve[]> {
    if (!epreuves.length) return [];
    const db = this.prisma.client;
    const attendus = await inscritsAttendus(db, s, epreuves.length === 1 ? epreuves[0]!.codeMatiere : undefined);
    const ids = [...new Set(epreuves.flatMap((e) => attendus.get(e.codeMatiere) ?? []))];
    const autorisations = ids.length
      ? await this.autorisations.autorisationsDe(s.anneeId, ids, s.semestre === 2 ? 2 : 1)
      : new Map<string, { autorise: boolean }>();
    const autorises = new Set(ids.filter((id) => autorisations.get(id)?.autorise));
    const copies = await db.copie.findMany({
      where: { epreuveId: { in: epreuves.map((e) => e.id) }, annulee: false },
      select: { epreuveId: true, inscriptionId: true, rattachement: true },
    });
    const parEpreuve = new Map<string, typeof copies>();
    for (const c of copies) parEpreuve.set(c.epreuveId, [...(parEpreuve.get(c.epreuveId) ?? []), c]);
    return epreuves.map((e) => {
      const propres = parEpreuve.get(e.id) ?? [];
      const inscrits = attendus.get(e.codeMatiere) ?? [];
      const avecEnTete = new Set(propres.map((c) => c.inscriptionId));
      const sansEnTete = inscrits.filter((id) => !avecEnTete.has(id));
      const effectifs: EffectifsEpreuve = {
        inscrits: inscrits.length,
        solvables: inscrits.filter((id) => autorises.has(id)).length,
        presents: e.nombrePresents,
        copies: propres.length,
        enTetes: propres.filter((c) => c.rattachement === 'RATTACHEE').length,
      };
      return {
        vue: CoherenceEpreuveSchema.parse({
          epreuveId: e.id,
          codeMatiere: e.codeMatiere,
          effectifs,
          controles: controlerEffectifs(effectifs),
          identification: identifier(effectifs, sansEnTete.length),
        }),
        sansEnTete,
        autorises,
      };
    });
  }
}
