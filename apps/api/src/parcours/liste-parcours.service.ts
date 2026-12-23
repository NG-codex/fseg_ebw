// Liste des parcours par niveau (É-22, `/parcours?niveau=`, F-58 L) : les redoublants et les dettes se suivent niveau
// par niveau, jamais dans une liste mélangée (critère 7). Pour un niveau de l'année, trois sections séparées :
//   1. redoublants inscrits à ce niveau (matières reprises et dispensées, redoublements et alerte RG-25) ;
//   2. dettes dans ce niveau : inscrits au niveau supérieur qui doivent des matières de ce niveau (RG-22) ;
//   3. passages conditionnels vers le niveau supérieur : étudiants venus de ce niveau, inscrits plus haut avec des
//      dettes. Le niveau d'origine est celui de leur dernière inscription antérieure ; sans inscription antérieure
//      connue (étudiant repris d'un autre système), le niveau de l'année immédiatement inférieur dans le cycle.
// Aucune note n'est renvoyée : seulement des codes de matières et l'état du programme. Impression en PDF avec l'en-tête
// et le pied de la version de l'établissement en vigueur (invariant 9), textes du catalogue (invariant 15).
import { Inject, Injectable } from '@nestjs/common';
import { Decimal } from '@fseg/calcul';
import type { EtatProgramme, ListeParcours, ListeParcoursRequete } from '@fseg/contrats';
import type { Prisma } from '../generated/prisma/client.js';
import { contexteCourant } from '../commun/contexte.js';
import { erreurs } from '../commun/erreurs.js';
import { traduire, type Langue } from '../commun/i18n.js';
import { CONFIG, type Config } from '../config/config.js';
import { enteteDepuisEtablissement, piedDepuisEtablissement } from '../editions/editions.service.js';
import {
  formatDate,
  formatHeure,
  htmlDocument,
  htmlEntete,
  htmlPied,
  type DocumentListe,
  type Section,
} from '../editions/gabarits.js';
import { NavigateurPdf } from '../editions/navigateur.js';
import { AnneesService } from '../parametrage/annees.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { libelleFormation } from './programme.regles.js';

const AVEC_ETUDIANT = {
  etudiant: true,
  formation: { include: { niveau: true, filiere: true, specialite: true } },
  programme: { include: { matiere: { include: { ue: { include: { formation: { select: { niveauId: true } } } } } } } },
} satisfies Prisma.InscriptionInclude;

type InscriptionLue = Prisma.InscriptionGetPayload<{ include: typeof AVEC_ETUDIANT }>;
type NiveauLu = Prisma.NiveauGetPayload<{ include: { cycle: true } }>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TYPE_DOCUMENT = 'LISTE_PARCOURS'; // clé des mentions de pied propres au document (É-21), s'il y en a

export function etatProgramme(i: { programme: unknown[]; programmeValideParId: string | null }): EtatProgramme {
  if (!i.programme.length) return 'A_GENERER';
  return i.programmeValideParId ? 'VALIDE' : 'A_VALIDER';
}

const parNom = (a: InscriptionLue, b: InscriptionLue) =>
  a.etudiant.noms.localeCompare(b.etudiant.noms) ||
  a.etudiant.prenoms.localeCompare(b.etudiant.prenoms) ||
  a.etudiant.matricule.localeCompare(b.etudiant.matricule);

function identite(i: InscriptionLue) {
  return {
    inscriptionId: i.id,
    etudiantId: i.etudiantId,
    matricule: i.etudiant.matricule,
    noms: i.etudiant.noms,
    prenoms: i.etudiant.prenoms,
    formation: libelleFormation(i.formation),
    filiere: i.formation.filiere.code,
    specialite: i.formation.specialite?.code ?? null,
    etatProgramme: etatProgramme(i),
  };
}

const codes = (lignes: InscriptionLue['programme']) => [...new Set(lignes.map((l) => l.matiere.code))].sort();

@Injectable()
export class ListeParcoursService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly annees: AnneesService,
    private readonly navigateur: NavigateurPdf,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  async lister(r: ListeParcoursRequete): Promise<ListeParcours> {
    const db = this.prisma.client;
    const annee = await this.annees.anneeOuOuverte(r.annee);
    const formations = await db.formation.findMany({
      where: { anneeId: annee.id },
      select: { niveau: { include: { cycle: true } } },
    });
    const niveaux = [...new Map(formations.map((f) => [f.niveau.id, f.niveau])).values()].sort(
      (a, b) => a.cycle.code.localeCompare(b.cycle.code) || a.ordre - b.ordre || a.code.localeCompare(b.code),
    );
    let niveau: NiveauLu | null = niveaux[0] ?? null;
    if (r.niveau) {
      niveau = await db.niveau.findFirst({
        where: { OR: [{ code: r.niveau.toUpperCase() }, ...(UUID.test(r.niveau) ? [{ id: r.niveau }] : [])] },
        include: { cycle: true },
      });
      if (!niveau) throw erreurs.introuvable({ objet: 'Niveau' });
    }
    const jeu = await this.annees.jeuReglesEnVigueur(annee.id);
    const limitesDettes = {
      maxUe: jeu?.parametres.dettes.maxUe ?? null,
      maxCredits: jeu?.parametres.dettes.maxCredits ?? null,
    };
    const vueNiveau = (n: NiveauLu) => ({ id: n.id, code: n.code, libelle: n.libelle, libelleEn: n.libelleEn });
    const base = { annee: { id: annee.id, libelle: annee.libelle }, niveaux: niveaux.map(vueNiveau), limitesDettes };
    if (!niveau)
      return {
        ...base,
        niveau: null,
        compteurs: { redoublants: 0, dettes: 0, passages: 0, aValider: 0 },
        redoublants: [],
        dettes: [],
        passages: [],
      };
    const niveauId = niveau.id;

    // 1. Redoublants du niveau, avec leurs redoublements antérieurs au même niveau (RG-25).
    const redoublants = (
      await db.inscription.findMany({
        where: { statut: 'REDOUBLANT', formation: { anneeId: annee.id, niveauId } },
        include: AVEC_ETUDIANT,
      })
    ).sort(parNom);
    const anterieures = await db.inscription.findMany({
      where: {
        etudiantId: { in: redoublants.map((i) => i.etudiantId) },
        formation: { niveauId, annee: { dateDebut: { lt: annee.dateDebut } } },
      },
      select: { etudiantId: true },
    });
    const maximum = jeu?.parametres.redoublement.redoublementsMax ?? null;

    // 2. Dettes portant sur des matières de ce niveau (lignes DETTE non retirées).
    const estDetteDuNiveau = (l: InscriptionLue['programme'][number]) =>
      l.type === 'DETTE' && !l.annulee && l.matiere.ue.formation.niveauId === niveauId;
    const dettes = (
      await db.inscription.findMany({
        where: {
          formation: { anneeId: annee.id },
          programme: { some: { type: 'DETTE', annulee: false, matiere: { ue: { formation: { niveauId } } } } },
        },
        include: AVEC_ETUDIANT,
      })
    ).sort(parNom);

    // 3. Passages conditionnels venus de ce niveau.
    const candidats = await db.inscription.findMany({
      where: {
        statut: 'PASSAGE_CONDITIONNEL',
        formation: { anneeId: annee.id, niveau: { cycleId: niveau.cycleId, ordre: { gt: niveau.ordre } } },
      },
      include: AVEC_ETUDIANT,
    });
    const precedentes = await db.inscription.findMany({
      where: {
        etudiantId: { in: candidats.map((i) => i.etudiantId) },
        formation: { annee: { dateDebut: { lt: annee.dateDebut } } },
      },
      select: { etudiantId: true, formation: { select: { niveauId: true, annee: { select: { dateDebut: true } } } } },
      orderBy: { formation: { annee: { dateDebut: 'desc' } } },
    });
    const origine = new Map<string, string>();
    for (const p of precedentes) if (!origine.has(p.etudiantId)) origine.set(p.etudiantId, p.formation.niveauId);
    const duCycle = niveaux.filter((n) => n.cycleId === niveau.cycleId);
    const inferieur = (ordre: number) => duCycle.filter((n) => n.ordre < ordre).at(-1)?.id;
    const passages = candidats
      .filter((i) => (origine.get(i.etudiantId) ?? inferieur(i.formation.niveau.ordre)) === niveauId)
      .sort(parNom);

    const aValider = new Set(
      [...redoublants, ...dettes].filter((i) => etatProgramme(i) === 'A_VALIDER').map((i) => i.id),
    ).size;
    return {
      ...base,
      niveau: vueNiveau(niveau),
      compteurs: {
        redoublants: redoublants.length,
        dettes: dettes.length,
        passages: passages.length,
        aValider,
      },
      redoublants: redoublants.map((i) => {
        const nombre = anterieures.filter((a) => a.etudiantId === i.etudiantId).length;
        const actives = i.programme.filter((l) => !l.annulee);
        return {
          ...identite(i),
          redoublements: { nombre, maximum, depassement: maximum !== null && nombre > maximum },
          reprises: codes(actives.filter((l) => l.type === 'REPRISE' && !l.dispensee)),
          dispensees: codes(actives.filter((l) => l.dispensee)),
        };
      }),
      dettes: dettes.map((i) => ({
        ...identite(i),
        niveauInscription: i.formation.niveau.code,
        codes: codes(i.programme.filter(estDetteDuNiveau)),
      })),
      passages: passages.map((i) => {
        const lignes = i.programme.filter((l) => l.type === 'DETTE' && !l.annulee);
        return {
          ...identite(i),
          niveauInscription: i.formation.niveau.code,
          nombreDettes: lignes.length,
          ues: new Set(lignes.map((l) => l.matiere.ueId)).size,
          credits: lignes.reduce((s, l) => s.plus(l.matiere.credits.toString()), new Decimal(0)).toFixed(2),
        };
      }),
    };
  }

  // Document de la liste d'un niveau : les trois sections, chacune avec son titre et son effectif.
  document(liste: ListeParcours, langue: Langue, maintenant = new Date()): DocumentListe {
    const t = (cle: string, p?: Record<string, unknown>) => traduire(cle, langue, p);
    const c = (cle: string) => traduire(`editions.colonnes.${cle}`, langue);
    const etat = (e: EtatProgramme) => traduire(`e22.etats.${e}`, langue);
    const etiquette = (cle: string) =>
      traduire('editions.cartouche.etiquette', langue, { libelle: traduire(`editions.cartouche.${cle}`, langue) });
    const niveau = liste.niveau;
    const libelleNiveau = niveau ? (langue === 'EN' && niveau.libelleEn) || niveau.libelle : '';
    const nom = (e: { noms: string; prenoms: string }) => `${e.noms} ${e.prenoms}`.trim();
    const effectif = (n: number) => [traduire('editions.effectif', langue, { n })];
    const section = (titre: string, colonnes: Section['colonnes'], lignes: Section['lignes']): Section => ({
      titre,
      feuille: titre.slice(0, 31),
      nouvellePage: false,
      colonnes,
      lignes,
      resume: effectif(lignes.length),
    });
    const numero = { libelle: c('numero'), type: 'nombre' as const, largeur: '9mm' };
    const matricule = { libelle: c('matricule'), largeur: '24mm' };
    return {
      titre: t('editions.parcoursNiveau.titre', { niveau: libelleNiveau }).toLocaleUpperCase(
        langue === 'EN' ? 'en-GB' : 'fr-FR',
      ),
      libelleType: t('editions.parcoursNiveau.type'),
      cartouche: [
        { libelle: etiquette('anneeAcademique'), valeur: liste.annee.libelle },
        { libelle: etiquette('niveau'), valeur: libelleNiveau },
      ],
      dateEdition: traduire('editions.editionDuHeure', langue, {
        date: formatDate(maintenant),
        heure: formatHeure(maintenant),
      }),
      sections: [
        section(
          t('editions.parcoursNiveau.sections.redoublants'),
          [
            numero,
            matricule,
            { libelle: c('nomsPrenoms') },
            { libelle: c('formation'), largeur: '22mm' },
            { libelle: t('editions.parcoursNiveau.colonnes.redoublements'), type: 'nombre', largeur: '18mm' },
            { libelle: t('editions.parcoursNiveau.colonnes.reprises') },
            { libelle: t('editions.parcoursNiveau.colonnes.dispensees') },
            { libelle: t('editions.parcoursNiveau.colonnes.etat'), largeur: '22mm' },
          ],
          liste.redoublants.map((r, i) => [
            i + 1,
            r.matricule,
            nom(r),
            r.formation,
            r.redoublements.depassement
              ? t('editions.parcoursNiveau.depassement', { n: r.redoublements.nombre, max: r.redoublements.maximum })
              : r.redoublements.nombre,
            r.reprises.join(', '),
            r.dispensees.join(', '),
            etat(r.etatProgramme),
          ]),
        ),
        section(
          t('editions.parcoursNiveau.sections.dettes'),
          [
            numero,
            matricule,
            { libelle: c('nomsPrenoms') },
            { libelle: c('niveauInscription'), largeur: '24mm' },
            { libelle: t('editions.parcoursNiveau.colonnes.codesDus') },
            { libelle: t('editions.parcoursNiveau.colonnes.etat'), largeur: '22mm' },
          ],
          liste.dettes.map((d, i) => [
            i + 1,
            d.matricule,
            nom(d),
            d.formation,
            d.codes.join(', '),
            etat(d.etatProgramme),
          ]),
        ),
        section(
          t('editions.parcoursNiveau.sections.passages'),
          [
            numero,
            matricule,
            { libelle: c('nomsPrenoms') },
            { libelle: c('niveauInscription'), largeur: '24mm' },
            { libelle: t('editions.parcoursNiveau.colonnes.nombreDettes'), type: 'nombre', largeur: '18mm' },
            { libelle: t('editions.parcoursNiveau.colonnes.creditsDettes'), type: 'nombre', largeur: '20mm' },
            { libelle: t('editions.parcoursNiveau.colonnes.etat'), largeur: '22mm' },
          ],
          liste.passages.map((p, i) => [
            i + 1,
            p.matricule,
            nom(p),
            p.formation,
            p.nombreDettes,
            Number(p.credits),
            etat(p.etatProgramme),
          ]),
        ),
      ],
      mentions:
        liste.limitesDettes.maxUe !== null || liste.limitesDettes.maxCredits !== null
          ? [
              t('editions.parcoursNiveau.limites', {
                ue: liste.limitesDettes.maxUe ?? '-',
                credits: liste.limitesDettes.maxCredits ?? '-',
              }),
            ]
          : [],
    };
  }

  // GET /parcours/impression : PDF de la liste du niveau, en-tête de la version de l'établissement en vigueur.
  async imprimer(r: ListeParcoursRequete): Promise<{ contenu: Buffer; nom: string }> {
    const langue: Langue = r.langue ? (r.langue === 'en' ? 'EN' : 'FR') : (contexteCourant()?.langue ?? 'FR');
    const liste = await this.lister(r);
    const etablissement = await this.prisma.client.etablissement.findFirst({
      where: { enVigueur: true, dateEffet: { lte: new Date() } },
      orderBy: { version: 'desc' },
    });
    if (!etablissement) throw erreurs.regleMetier('erreurs.editions.sansEtablissement');
    const maintenant = new Date();
    const doc = this.document(liste, langue, maintenant);
    const entete = htmlEntete(await enteteDepuisEtablissement(etablissement, this.config.CHEMIN_STOCKAGE), langue);
    const html = htmlDocument('liste.html', doc, { entete, provisoire: false, langue });
    const pied = htmlPied(
      piedDepuisEtablissement(etablissement, {
        type: TYPE_DOCUMENT,
        libelleType: doc.libelleType,
        langue,
        dateEdition: formatDate(maintenant),
        reference: null,
      }),
      langue,
    );
    const contenu = await this.navigateur.imprimer(html, { pied, paysage: true });
    return { contenu, nom: `parcours-${(liste.niveau?.code ?? 'niveau').toLowerCase()}-${liste.annee.libelle}.pdf` };
  }
}
