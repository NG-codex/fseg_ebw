// Limite des tentatives de connexion par adresse IP (É-01) : au plus N tentatives par fenêtre d'une minute, pour
// gêner l'essai de mots de passe sur de nombreux comptes. Complète le blocage par compte (5 échecs, 15 minutes).
// En mémoire : une seule instance de l'API sert la faculté (DA-01) ; un redémarrage remet les compteurs à zéro.
export class LimiteurParIp {
  private readonly fenetres = new Map<string, { debut: number; nombre: number }>();

  constructor(
    private readonly maximum: number,
    private readonly dureeMs = 60_000,
  ) {}

  // Vrai si la tentative est acceptée ; compte la tentative.
  accepter(ip: string | undefined, maintenant = Date.now()): boolean {
    const cle = ip ?? 'inconnue';
    const f = this.fenetres.get(cle);
    if (!f || maintenant - f.debut >= this.dureeMs) {
      this.fenetres.set(cle, { debut: maintenant, nombre: 1 });
      if (this.fenetres.size > 10_000) this.purger(maintenant);
      return true;
    }
    f.nombre += 1;
    return f.nombre <= this.maximum;
  }

  private purger(maintenant: number): void {
    for (const [cle, f] of this.fenetres) if (maintenant - f.debut >= this.dureeMs) this.fenetres.delete(cle);
  }
}
