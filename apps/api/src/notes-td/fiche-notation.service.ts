// Fiche de notation des TD (É-09, F-19 L) : feuille à remplir à la main par l'enseignant, puis remise à l'opérateur de
// saisie. Les étudiants sont ceux de la grille (RG-19, RG-20) ; les cases de notes sont toujours vides, même quand des
// notes sont déjà saisies. Ce n'est pas la liste de contrôle de RG-53 : elle n'est ni conservée ni comptée dans les
// réimpressions. En-tête et pied de la version de l'établissement en vigueur (invariant 9), textes du catalogue.
import { Inject, Injectable } from '@nestjs/common';
import type { FicheNotationRequete } from '@fseg/contrats';
import { contexteCourant } from '../commun/contexte.js';
import { erreurs } from '../commun/erreurs.js';
import { traduire, type Langue } from '../commun/i18n.js';
import { CONFIG, type Config } from '../config/config.js';
import { enteteDepuisEtablissement, piedDepuisEtablissement } from '../editions/editions.service.js';
import {
  formatDate,
  htmlDocument,
  htmlEntete,
  htmlPied,
  type Colonne,
  type DocumentListe,
} from '../editions/gabarits.js';
import { NavigateurPdf } from '../editions/navigateur.js';
import { libelleFormation } from '../parcours/programme.regles.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { NotesTdService, type InscritTd, type MatiereTdComplete } from './notes-td.service.js';

const TYPE_DOCUMENT = 'FICHE_NOTATION_TD'; // clé des mentions de pied propres au document (É-21), s'il y en a

@Injectable()
export class FicheNotationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notes: NotesTdService,
    private readonly navigateur: NavigateurPdf,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  // GET /matieres/{id}/notes-td/fiche (F-19 L ; ENS : ses matières).
  async imprimer(matiereId: string, r: FicheNotationRequete): Promise<{ contenu: Buffer; nom: string }> {
    const langue: Langue = r.langue ? (r.langue === 'en' ? 'EN' : 'FR') : (contexteCourant()?.langue ?? 'FR');
    const db = this.prisma.client;
    const m = await this.notes.matiere(db, matiereId);
    await this.notes.exiger(m, 'F-19', 'L');
    const inscrits = await this.notes.inscrits(db, m);
    if (!inscrits.length) throw erreurs.regleMetier('erreurs.notesTd.ficheSansEtudiant');
    const etablissement = await db.etablissement.findFirst({
      where: { enVigueur: true, dateEffet: { lte: new Date() } },
      orderBy: { version: 'desc' },
    });
    if (!etablissement) throw erreurs.regleMetier('erreurs.editions.sansEtablissement');
    const maintenant = formatDate(new Date());
    const doc = await this.document(m, inscrits, langue, maintenant);
    const entete = htmlEntete(await enteteDepuisEtablissement(etablissement, this.config.CHEMIN_STOCKAGE), langue);
    const html = htmlDocument('liste.html', doc, { entete, provisoire: false, langue });
    const pied = htmlPied(
      piedDepuisEtablissement(etablissement, {
        type: TYPE_DOCUMENT,
        libelleType: doc.libelleType,
        langue,
        dateEdition: maintenant,
        reference: null,
      }),
      langue,
    );
    const contenu = await this.navigateur.imprimer(html, { pied, paysage: false });
    return { contenu, nom: `fiche-notation-td-${m.code}.pdf` };
  }

  private async document(
    m: MatiereTdComplete,
    inscrits: InscritTd[],
    langue: Langue,
    date: string,
  ): Promise<DocumentListe> {
    const t = (cle: string, p?: Record<string, unknown>) => traduire(cle, langue, p);
    const ligne = (cle: string, valeur: string) => ({
      libelle: t('editions.cartouche.etiquette', { libelle: t(`editions.cartouche.${cle}`) }),
      valeur,
    });
    const intitule = (x: { code: string; intitule: string; intituleEn: string | null }) =>
      `${x.code} - ${langue === 'EN' ? (x.intituleEn ?? x.intitule) : x.intitule}`;
    const affectations = await this.prisma.client.affectationEnseignement.findMany({
      where: { matiereId: m.id, statut: 'VALIDEE', dateFin: null, role: { in: ['RESPONSABLE', 'CHARGE_TD'] } },
      include: { enseignant: true },
      orderBy: { dateDebut: 'asc' },
    });
    const noms = (role: string) =>
      [
        ...new Set(
          affectations.filter((a) => a.role === role).map((a) => `${a.enseignant.prenoms} ${a.enseignant.nom}`.trim()),
        ),
      ].join(', ') || t('editions.cartouche.nonRenseigne');
    const bornes = await this.notes.bornes(m.ue.formation.anneeId);
    const note = (cle: string, max: number): Colonne => ({
      libelle: t(`editions.ficheNotationTd.colonnes.${cle}`, { max }),
      largeur: '27mm',
      classe: 'emargement', // case assez haute pour écrire
    });
    const colonnes =
      m.modeTd === 'CC_SEUL'
        ? [note('controleContinu', bornes.ccSeulMax)]
        : [
            note('presence', bornes.presenceMax),
            note('controleContinu', bornes.controleContinuMax),
            note('total', bornes.presenceMax + bornes.controleContinuMax),
          ];
    return {
      titre: t('editions.ficheNotationTd.titre'),
      libelleType: t('editions.ficheNotationTd.type'),
      mentions: [t('editions.ficheNotationTd.consigne')],
      cartouche: [
        ligne('anneeAcademique', m.ue.formation.annee.libelle),
        ligne('semestre', String(m.ue.semestre)),
        ligne('formations', libelleFormation(m.ue.formation)),
        ligne('ue', intitule(m.ue)),
        ligne('matiere', intitule(m)),
        ligne('enseignantResponsable', noms('RESPONSABLE')),
        ligne('chargesTd', noms('CHARGE_TD')),
      ],
      dateEdition: t('editions.editionDu', { date }),
      sections: [
        {
          feuille: t('editions.feuilles.liste'),
          nouvellePage: false,
          colonnes: [
            { libelle: t('editions.colonnes.numero'), type: 'nombre', largeur: '10mm' },
            { libelle: t('editions.colonnes.matricule'), largeur: '24mm' },
            { libelle: t('editions.colonnes.nomsPrenoms') },
            ...colonnes,
          ],
          lignes: inscrits.map((i, n) => [
            n + 1,
            i.etudiant.matricule,
            `${i.etudiant.noms} ${i.etudiant.prenoms}`.trim(),
            ...colonnes.map(() => null),
          ]),
          resume: [t('editions.effectif', { n: inscrits.length })],
        },
      ],
      signatures: [
        { qualite: t('editions.ficheNotationTd.remise'), nom: null },
        { qualite: t('editions.ficheNotationTd.reception'), nom: null },
      ],
    };
  }
}
