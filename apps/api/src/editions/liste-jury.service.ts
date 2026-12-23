// Document du jury de synthèse (LISTE_JURY, RG-44, DA-75 ; maquette docs/maquettes/stitch/liste-jury.html) : une
// liste du jury telle qu'elle est enregistrée (instantané, jamais recalculé ici), imprimée pour signature. Sous
// l'en-tête commun de l'établissement (invariant 9, injecté par EditionsService) : référence de la liste, quatre
// lignes « JURY DE SYNTHÈSE DE … / EN DATE DU … / SESSION D'EXAMEN DU … / nature de la liste », cartouche du parcours
// en petites capitales, formule, tableau (rang, noms et prénoms, matricule, % CAP, moyenne sur 20, mention ; ni cote
// ni moyenne sur 4), signatures des membres et du président du jury. Aucun texte fixe : tout vient des catalogues.
import { Injectable } from '@nestjs/common';
import type { LigneListeJury } from '@fseg/contrats';
import { erreurs } from '../commun/erreurs.js';
import { traduire, type Langue } from '../commun/i18n.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { echapper, formatDate, type Colonne, type DocumentListe } from './gabarits.js';

export interface ParametresListeJury {
  liste: string;
}

const FUSEAU = 'Africa/Douala';
const majuscules = (texte: string, langue: Langue) => texte.toLocaleUpperCase(langue === 'EN' ? 'en-GB' : 'fr-FR');
// « 17 SEPTEMBRE 2026 » : date en toutes lettres dans la langue du document.
const dateLongue = (d: Date, langue: Langue) =>
  majuscules(
    new Intl.DateTimeFormat(langue === 'EN' ? 'en-GB' : 'fr-FR', {
      timeZone: FUSEAU,
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(d),
    langue,
  );
const nombre = (v: string | null, langue: Langue) =>
  v === null
    ? ''
    : new Intl.NumberFormat(langue === 'EN' ? 'en-GB' : 'fr-FR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(Number(v));

@Injectable()
export class ListeJuryService {
  constructor(private readonly prisma: PrismaService) {}

  async verifierDemande(p: ParametresListeJury): Promise<void> {
    if (!(await this.prisma.client.listeJury.findUnique({ where: { id: p.liste }, select: { id: true } })))
      throw erreurs.introuvable({ objet: 'ListeJury' });
  }

  async construire(p: ParametresListeJury, langue: Langue, o: { maintenant: Date }): Promise<DocumentListe> {
    const db = this.prisma.client;
    const t = (cle: string, params?: Record<string, unknown>) => traduire(cle, langue, params);
    const liste = await db.listeJury.findUnique({
      where: { id: p.liste },
      include: { jury: { include: { annee: true } } },
    });
    if (!liste) throw erreurs.introuvable({ objet: 'ListeJury' });
    const jury = liste.jury;
    const formations = await db.formation.findMany({
      where: { id: { in: (jury.formationIds as string[]) ?? [] } },
      include: { niveau: { include: { cycle: true } }, filiere: true, specialite: true },
      orderBy: { id: 'asc' },
    });
    const precedente = liste.listePrecedenteId
      ? await db.listeJury.findUnique({ where: { id: liste.listePrecedenteId } })
      : null;
    const contenu = (liste.contenu ?? {}) as { lignes?: LigneListeJury[]; retraits?: LigneListeJury[] };
    const lignes = contenu.lignes ?? [];
    const retraits = contenu.retraits ?? [];
    const libelle = (x: { libelle: string; libelleEn: string | null }) =>
      langue === 'EN' && x.libelleEn ? x.libelleEn : x.libelle;
    const f = formations[0];
    const unique = <T>(v: T[]) => [...new Set(v)];
    const filieres = unique(formations.map((x) => libelle(x.filiere))).join(', ');
    const specialites = unique(
      formations.map((x) =>
        x.specialite ? `${x.specialite.code} - ${libelle(x.specialite)}` : t('editions.cartouche.sansSpecialite'),
      ),
    ).join(', ');
    const nature = t(`editions.jury.natures.${liste.nature}`);
    const sessionExamen = dateLongue(jury.dateSessionExamen, langue);
    const titre = t('editions.jury.titre', { intitule: majuscules(jury.intitule, langue) });

    // Référence de la liste, en haut à droite : « Réf. : Jury 2025-2026 / LICENCE-L3-AED / liste n° 2 (additive) ».
    const codes = unique(formations.map((x) => [x.niveau.code, x.specialite?.code ?? x.filiere.code].join('-'))).join(
      ', ',
    );
    const reference = t(liste.nature === 'INITIALE' ? 'editions.jury.reference' : 'editions.jury.referenceNature', {
      annee: jury.annee.libelle,
      formations: f ? `${majuscules(libelle(f.niveau.cycle), langue)}-${codes}` : '',
      numero: liste.numero,
      nature: t(`editions.jury.naturesCourtes.${liste.nature}`),
    });
    const sep = '  ·  ';
    const cartouche = [
      [
        `${t('editions.jury.cartouche.filiere')} : ${filieres}`,
        `${t('editions.jury.cartouche.specialite')} : ${specialites}`,
      ].join(sep),
      [
        `${t('editions.jury.cartouche.grade')} : ${f ? libelle(f.niveau.cycle) : ''}`,
        `${t('editions.jury.cartouche.niveau')} : ${f ? libelle(f.niveau) : ''}`,
        `${t('editions.jury.cartouche.semestre')} : ${t('editions.cartouche.tous')}`,
        `${t('editions.jury.cartouche.annee')} : ${jury.annee.libelle}`,
      ].join(sep),
    ];
    const formule =
      liste.nature === 'RECTIFICATIVE'
        ? t('editions.jury.formules.RECTIFICATIVE', {
            numero: precedente?.numero ?? '',
            date: precedente ? formatDate(precedente.dateListe) : '',
            motif: liste.motif ?? '',
          })
        : t(`editions.jury.formules.${jury.portee}`, {
            cycle: f ? libelle(f.niveau.cycle) : '',
            date: sessionExamen.toLocaleLowerCase(langue === 'EN' ? 'en-GB' : 'fr-FR'),
          });

    const colonnes: Colonne[] = [
      { libelle: t('editions.colonnes.numero'), type: 'nombre' },
      { libelle: t('editions.colonnes.nomsPrenoms') },
      { libelle: t('editions.colonnes.matricule') },
      { libelle: t('editions.jury.colonnes.pourcentage'), type: 'note' },
      { libelle: t('editions.jury.colonnes.moyenne'), type: 'note' },
      { libelle: t('editions.colonnes.mention') },
    ];
    const mention = (l: LigneListeJury) => (langue === 'EN' ? (l.mentionEn ?? l.mention) : l.mention) ?? '';
    const tableau = (ls: LigneListeJury[]) => {
      const tetes = colonnes.map((c, i) => `<th scope="col" class="c${i + 1}">${echapper(c.libelle)}</th>`).join('');
      const corps = ls.length
        ? ls
            .map(
              (l) =>
                `<tr><td class="c1">${l.rang}</td><td class="c2">${echapper(l.nomsPrenoms)}</td>` +
                `<td class="c3">${echapper(l.matricule)}</td><td class="c4">${nombre(l.pourcentage, langue)}</td>` +
                `<td class="c5">${nombre(l.moyenne, langue)}</td><td class="c6">${echapper(mention(l))}</td></tr>`,
            )
            .join('')
        : `<tr><td class="vide" colspan="6">${echapper(t('editions.aucun'))}</td></tr>`;
      return `<table class="jury-tableau"><thead><tr>${tetes}</tr></thead><tbody>${corps}</tbody></table>`;
    };
    const sousTitre = (cle: string) => `<p class="jury-sous-titre">${echapper(t(cle))}</p>`;
    const corpsListe =
      liste.nature === 'RECTIFICATIVE'
        ? (lignes.length ? sousTitre('editions.jury.corrections') + tableau(lignes) : '') +
          (retraits.length ? sousTitre('editions.jury.retraits') + tableau(retraits) : '')
        : tableau(lignes);
    const html =
      `<p class="jury-reference">${echapper(reference)}</p>` +
      `<section class="jury-titre"><p class="l1">${echapper(titre)}</p>` +
      `<p class="l2">${echapper(t('editions.jury.enDateDu', { date: dateLongue(jury.dateJury, langue) }))}</p>` +
      `<p class="l3">${echapper(t('editions.jury.sessionDu', { date: sessionExamen }))}</p>` +
      `<p class="l4">${liste.nature === 'INITIALE' ? '&nbsp;' : echapper(majuscules(nature, langue))}</p></section>` +
      `<section class="jury-cartouche">${cartouche.map((c) => `<p>${echapper(c)}</p>`).join('')}</section>` +
      `<p class="jury-formule">${echapper(formule)}</p>` +
      corpsListe +
      `<section class="jury-signatures"><div class="membres"><p>${echapper(t('editions.jury.membres'))}</p></div>` +
      `<div class="president"><div><p class="qualite">${echapper(t('editions.jury.president'))}</p>` +
      `<p class="nom">${echapper(jury.presidentNom ?? '')}</p>` +
      `<div class="cachet">${echapper(t('editions.jury.cachet'))}</div></div></div></section>`;

    const ligneExcel = (l: LigneListeJury) => [
      l.rang,
      l.nomsPrenoms,
      l.matricule,
      l.pourcentage === null ? null : Number(l.pourcentage),
      l.moyenne === null ? null : Number(l.moyenne),
      mention(l),
    ];
    return {
      titre,
      libelleType: t('editions.libelles.LISTE_JURY'),
      cartouche: [
        { libelle: t('editions.jury.enDateDu', { date: '' }).trim(), valeur: formatDate(jury.dateJury) },
        { libelle: t('editions.jury.sessionDu', { date: '' }).trim(), valeur: formatDate(jury.dateSessionExamen) },
        { libelle: t('editions.jury.nature'), valeur: `${nature} (${liste.numero})` },
        { libelle: t('editions.jury.cartouche.filiere'), valeur: filieres },
        { libelle: t('editions.jury.cartouche.specialite'), valeur: specialites },
        { libelle: t('editions.jury.cartouche.annee'), valeur: jury.annee.libelle },
      ],
      dateEdition: t('editions.editionDu', { date: formatDate(o.maintenant) }),
      // Export Excel : le tableau ; le PDF est mis en page par le code (pages).
      sections: [
        {
          feuille: t('editions.jury.feuille'),
          nouvellePage: false,
          excelSeulement: true,
          colonnes,
          lignes: lignes.map(ligneExcel),
          resume: [formule],
        },
        ...(retraits.length
          ? [
              {
                titre: t('editions.jury.retraits'),
                feuille: t('editions.jury.feuilleRetraits'),
                nouvellePage: false,
                excelSeulement: true,
                colonnes,
                lignes: retraits.map(ligneExcel),
                resume: [],
              },
            ]
          : []),
      ],
      pages: [{ numero: null, html }],
    };
  }
}
