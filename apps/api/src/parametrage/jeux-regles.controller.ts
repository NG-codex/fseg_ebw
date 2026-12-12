// Routes du jeu de règles (É-04, F-05). Contrat de l'interface § 2.3. Séparation des rôles (critère 4) : la
// scolarité (E) prépare et soumet, le responsable des examens (V) valide ; aucun ne fait l'autre.
import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import {
  JeuReglesCreationSchema,
  JeuReglesModificationSchema,
  JeuxReglesRequeteSchema,
  TestRegleSchema,
  ValidationMotiveeSchema,
  ValidationSchema,
  type JeuReglesCreation,
  type JeuReglesVue,
  type ResultatTest,
  type TestRegle,
  type z,
} from '@fseg/contrats';
import { corps } from '../commun/validation.js';
import { Droit } from '../comptes/droits.js';
import { JeuxReglesService } from './jeux-regles.service.js';

@Controller('jeux-regles')
export class JeuxReglesController {
  constructor(private readonly jeux: JeuxReglesService) {}

  @Get()
  @Droit('F-05', 'L')
  lister(@Query(corps(JeuxReglesRequeteSchema)) r: z.infer<typeof JeuxReglesRequeteSchema>): Promise<JeuReglesVue[]> {
    return this.jeux.lister(r.annee);
  }

  @Get('schema')
  @Droit('F-05', 'L')
  schema() {
    return this.jeux.schema();
  }

  @Post()
  @Droit('F-05', 'E')
  creer(@Body(corps(JeuReglesCreationSchema)) d: JeuReglesCreation): Promise<JeuReglesVue> {
    return this.jeux.creer(d);
  }

  // Calcul d'essai ouvert à tous les profils qui lisent les règles (É-04 : « Tester : tous »).
  @Post('tester')
  @Droit('F-05', 'L')
  @HttpCode(200)
  tester(@Body(corps(TestRegleSchema)) d: TestRegle): Promise<ResultatTest> {
    return this.jeux.tester(d);
  }

  @Patch(':id')
  @Droit('F-05', 'E')
  modifier(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(JeuReglesModificationSchema)) d: z.infer<typeof JeuReglesModificationSchema>,
  ): Promise<JeuReglesVue> {
    return this.jeux.modifier(id, d.parametres, d.version);
  }

  @Post(':id/soumettre')
  @Droit('F-05', 'E')
  @HttpCode(200)
  soumettre(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(ValidationSchema)) d: { version?: number },
  ): Promise<JeuReglesVue> {
    return this.jeux.soumettre(id, d.version);
  }

  @Post(':id/valider')
  @Droit('F-05', 'V')
  @HttpCode(200)
  valider(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(corps(ValidationMotiveeSchema)) d: { motif?: string; version?: number },
  ): Promise<JeuReglesVue> {
    return this.jeux.valider(id, d.version, d.motif);
  }
}
