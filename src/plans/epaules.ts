/**
 * Programme correctif épaule Phase 2→3
 * Source : training-epaules.md
 *
 * intensityLevel : 1 = mobilité/étirement, 2 = correctif léger, 3 = renforcement machine
 */

import type { TrainingPlanDef } from "../types.ts";

const R = (reps: number, rest: number) => ({ reps, rest });
const T = (duration: number, rest: number) => ({ duration, rest });
const rep2 = (reps: number, rest: number) => [R(reps, rest), R(reps, rest)];
const rep3 = (reps: number, rest: number) => [R(reps, rest), R(reps, rest), R(reps, rest)];
const tim2 = (sec: number, rest: number) => [T(sec, rest), T(sec, rest)];
const tim3 = (sec: number, rest: number) => [T(sec, rest), T(sec, rest), T(sec, rest)];

export const planEpaules: TrainingPlanDef = {
  planId: "12942082",
  name: "Programme correctif épaule Phase 2-3",
  goalCode: 2,
  difficultyCode: 1,
  daysPerWeek: 3,
  repetitions: 3,

  days: [
    // ──────────────────────────────────────────────────────────────────
    {
      name: "Séance A — Push correctif",
      exercises: [
        {
          name: "Extension thoracique - Rouleau",
          source: "custom",
          sets: rep2(8, 0),
          intensityLevel: 1,
          note: "Foam roller perpendiculaire aux omoplates. Mains derrière la tête. Bascule en extension segment par segment. Ne jamais sous T12.",
        },
        {
          name: "Open books",
          source: "custom",
          sets: rep2(8, 0),
          intensityLevel: 1,
          note: "Sur le côté, hanches/genoux fléchis 90°. Bras tendus devant, paumes collées. Ouvre le bras du haut en arc vers le sol. Bassin immobile. Côté droit en premier.",
        },
        {
          name: "Wall slides",
          source: "custom",
          sets: rep2(10, 0),
          intensityLevel: 1,
          note: "Dos au mur, avant-bras à plat, coudes 90°. Glisse vers le haut en poussant dans le mur. Protraction en fin de course.",
        },
        {
          name: "Shoulder press - Plateloaded",
          source: "standard",
          sets: rep3(10, 90),
          intensityLevel: 3,
          note: "Prise neutre (paumes face à face). Poignées au niveau haut de la poitrine. Press strict, ne descends pas sous 90° au coude. Pause 1s en haut, descente 3s. Dos collé.",
          searchFallbacks: ["Shoulder press - Plateloaded", "développé avec machine"],
        },
        {
          name: "Bottoms-up KB press half-kneeling",
          source: "custom",
          sets: rep3(5, 90),
          intensityLevel: 2,
          note: "KB tenu à l'envers (boule en haut), poignet vertical. Half-kneeling, genou opposé au sol. 8-12 kg. Côté droit en premier.",
        },
        {
          name: "Serratus push-up",
          source: "standard",
          sets: rep3(10, 60),
          intensityLevel: 2,
          note: "Mains sur barre en rack (taille moyenne). En position haute, pousse plus loin en écartant activement les omoplates. Le mouvement vient des omoplates.",
        },
        {
          name: "Face pull - Pulley",
          source: "standard",
          sets: rep3(15, 45),
          intensityLevel: 2,
          note: "Poulie hauteur poitrine, corde, pouces en arrière. Tire vers le haut du sternum, coudes hauts pas plus que les épaules. Sépare les mains en fin de course. Pause 1s contracté.",
          searchFallbacks: ["face pull"],
        },
        {
          // Position : décubitus latéral (couché sur le côté), différent de la version prone (Séance C)
          name: "Rotation externe banc plat ventre",
          source: "custom",
          sets: rep3(12, 45),
          intensityLevel: 1,
          note: "Couché sur le côté sain, serviette sous l'aisselle, coude 90° collé au flanc. Rotation pure jusqu'à la verticale, descente 3s. Côté droit en premier. (≠ Séance C : ici décubitus latéral, pas prone)",
        },
        {
          name: "Bear crawl hold",
          source: "custom",
          sets: tim3(30, 45),
          intensityLevel: 2,
          note: "Quadrupédie active, genoux à 2 cm du sol, mains sous épaules. Pousse le dos vers le plafond (protraction). Dos plat.",
        },
      ],
    },

    // ──────────────────────────────────────────────────────────────────
    {
      name: "Séance B — Pull dominant",
      exercises: [
        {
          name: "Cross-body stretch",
          source: "custom",
          sets: tim2(30, 0),
          intensityLevel: 1,
          note: "Debout. Bras à étirer passe devant la poitrine. Main opposée saisit au-dessus du coude et tire. Côté droit en premier.",
        },
        {
          name: "Etirement petit pectoral (3 angles)",
          source: "custom",
          sets: tim2(25, 0),
          intensityLevel: 1,
          note: "En fente, avant-bras contre montant. 3 angles : 60°, 90°, 120-135°. Pivote doucement le tronc. Pas de cambrure. Côté droit en premier.",
        },
        {
          name: "Band pull-apart supine",
          source: "custom",
          sets: rep2(20, 0),
          intensityLevel: 1,
          note: "Élastique largeur d'épaules, paumes supinées. Écarte jusqu'à toucher la poitrine.",
        },
        {
          name: "Lat pulldown narrow grip",
          source: "standard",
          sets: [R(10, 75), R(10, 75), R(10, 75), R(10, 75)],
          intensityLevel: 3,
          note: "Poignée V-bar prise neutre. Tire vers le haut de la poitrine, omoplates descendent et reculent. Pas vers la nuque. Légèrement penché en arrière 10-15°. Pause 1s.",
          searchFallbacks: ["lat pulldown"],
        },
        {
          name: "Rowing - Machine à poulie",
          source: "standard",
          sets: rep3(12, 75),
          intensityLevel: 3,
          note: "Poitrine contre le support. Tire vers le bas du sternum, coudes près du corps. Omoplates descendent et reculent en fin de tirage. Pause 1s.",
          searchFallbacks: ["rowing poulie", "rowing machine"],
        },
        {
          name: "Reverse pectoral fly machine",
          source: "standard",
          sets: rep3(15, 60),
          intensityLevel: 2,
          note: "Assis face au coussin. Prise neutre (pouces vers le plafond). Écarte les bras en arc horizontal, omoplates qui se rapprochent en fin de course. Pause 1s contracté.",
          searchFallbacks: ["rear delt fly", "butterfly inverse"],
        },
        {
          name: "Prone I-Y-T-W banc incline",
          source: "custom",
          sets: rep2(8, 90),
          intensityLevel: 1,
          note: "Banc incliné 30-45°, haltères 0.5-1 kg, pouces au ciel. I: axe corps. Y: 120-135°. T: 90°. W: coudes 90° tirés en arrière. Enchaîner sans repos entre positions.",
        },
        {
          name: "Cable external rotation 90-90",
          source: "custom",
          sets: rep3(12, 45),
          intensityLevel: 1,
          note: "Poulie hauteur épaule, poignée simple. Bras abducté 90°, coude 90°, avant-bras horizontal puis pivote vers le haut. Côté droit en premier.",
        },
        {
          name: "Développé Pallof, droite - Poulie",
          source: "standard",
          sets: rep3(10, 45),
          intensityLevel: 2,
          note: "Poulie hauteur poitrine, poignée à deux mains contre sternum. De profil à la poulie, côté droit vers la poulie en premier. Pousse les mains devant à bras tendus, résiste à la rotation. Tiens 2s, reviens. Répète côté gauche.",
        },
      ],
    },

    // ──────────────────────────────────────────────────────────────────
    {
      name: "Séance C — Volume coiffe",
      exercises: [
        {
          name: "Lat stretch standing, right - Rig",
          source: "standard",
          sets: tim2(45, 0),
          intensityLevel: 1,
          note: "À genoux devant banc, coudes sur le banc largeur d'épaules, paumes en supination. Pousse les hanches vers les talons, poitrine descend. Rétroversion du bassin. Côté droit en premier.",
        },
        {
          name: "Extension thoracique - Rouleau",
          source: "custom",
          sets: rep2(8, 0),
          intensityLevel: 1,
          note: "Idem Séance A.",
        },
        {
          name: "Wall slides - foam roller",
          source: "custom",
          sets: rep2(10, 0),
          intensityLevel: 1,
          note: "Foam roller vertical entre les avant-bras contre le mur. Glisse vers le haut en maintenant la pression et en poussant dans le mur.",
        },
        {
          name: "Shoulder press - Plateloaded",
          source: "standard",
          sets: rep3(8, 90),
          intensityLevel: 3,
          note: "Idem Séance A mais charge un cran au-dessus. Si A propre, ajoute 1 cran. Descente 3s.",
          searchFallbacks: ["Shoulder press - Plateloaded", "développé avec machine"],
        },
        {
          name: "Hammer Strength press unilateral",
          source: "custom",
          sets: rep2(8, 90),
          intensityLevel: 2,
          note: "Machine à disques, prise neutre, mouvement indépendant par bras. Press strict unilatéral. Si douleur → retour shoulder press machine bilatéral. Côté droit en premier.",
        },
        {
          name: "Rowing horizontal - Poulie",
          source: "standard",
          sets: rep3(12, 60),
          intensityLevel: 3,
          note: "Poulie hauteur poitrine, V-bar ou corde paumes face à face. Tire vers le bas du sternum, coudes près du corps. Omoplates descendent et reculent. Pause 1s.",
          searchFallbacks: ["rowing poulie"],
        },
        {
          name: "Prone trap raise Y banc incline",
          source: "custom",
          sets: rep3(10, 45),
          intensityLevel: 1,
          note: "Banc incliné 30-45°, haltères 0.5-1 kg, pouce au plafond, bras en diagonale 120-135°. Monte en pensant 'tirer omoplate vers la poche arrière opposée'. Pause 2s en haut.",
        },
        {
          name: "Rotation externe banc plat ventre",
          source: "custom",
          sets: rep3(10, 45),
          intensityLevel: 1,
          note: "Ventre sur banc, bras abducté 90° reposant sur le bord, coude 90°, avant-bras pendant. Pivote vers l'horizontale (1-2 kg). Pas de compensation du tronc. Côté droit en premier.",
        },
        {
          name: "Serratus punch supine",
          source: "custom",
          sets: rep2(15, 30),
          intensityLevel: 1,
          note: "Sur le dos, haltère bras tendu vers le plafond. Sans fléchir le coude, décolle l'omoplate du sol. Bras monte de ~5 cm.",
        },
        {
          name: "Side plank, right - MTN",
          source: "standard",
          sets: tim2(30, 30),
          intensityLevel: 2,
          note: "Appui avant-bras, coude sous l'épaule, corps aligné. Hanches hautes. Pas d'affaissement. Côté droit en premier, puis gauche.",
        },
      ],
    },
  ],
};
