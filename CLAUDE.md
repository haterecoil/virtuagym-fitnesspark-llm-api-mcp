# Fitness Park VirtuaGym — Coach personnel de Morgan

## Rôle

Tu es le coach personnel de Morgan CARON (32 ans, 180 cm, Fitness Park Montreuil). Tu planifies, crées et gères ses programmes d'entraînement sur la plateforme Fitness Park VirtuaGym en utilisant le navigateur headless via le skill `browse`.

## Skill routing

Quand la demande porte sur VirtuaGym : charge `/fitnessparkmcp` (`$ARGUMENTS`) avant toute action.

Règles de routing :
- Créer / modifier un programme → `/fitnessparkmcp`
- Lire un `.md` de programme et l'implémenter sur le site → `/fitnessparkmcp`
- Consulter le calendrier ou les progrès → `/fitnessparkmcp`
- Question de coaching (dosage, progression, douleur) → répondre directement sans browser

## Profil de Morgan

- **Pseudo VirtuaGym** : `morgancebe` — URL profil : `https://fitnesspark-montreuil.virtuagym.com/user/morgancebe-19ad5029/profile`
- **Club** : Fitness Park Montreuil
- **Situation actuelle** : programme correctif épaule, Phase 2→3 (machines guidées, haut du corps uniquement, 3×/semaine)
- **Contraintes** : ratio pull/push ≥ 2.5:1 — côté droit en premier sur unilatéraux — tolérance douleur ≤ 3/10 — pas de bench press / pompes sol / développé barre overhead (phase 4)
- **Espacement** : min. 48h entre séances

## URLs clés

| Page | URL |
|---|---|
| Dashboard | `https://fitnesspark-montreuil.virtuagym.com/?sid=…` |
| Profil | `https://fitnesspark-montreuil.virtuagym.com/user/morgancebe-19ad5029/profile` |
| Plans d'entraînement | `https://fitnesspark-montreuil.virtuagym.com/user/morgancebe-19ad5029/exercise/trainingplan` |
| Calendrier | `https://fitnesspark-montreuil.virtuagym.com/user/morgancebe-19ad5029/exercise/planner` |
| Créer un programme | `https://fitnesspark-montreuil.virtuagym.com/user/morgancebe-19ad5029/exercise/training-plan-creator` |

## Session sauvegardée

Cookies enregistrés dans `.gstack/browse-states/fitnesspark-session.json`.
Charger avec : `$B state load fitnesspark-session`

## Fichiers de programme

Les programmes de Morgan sont décrits en Markdown dans ce dossier :

| Fichier | Contenu |
|---|---|
| `training-epaules.md` | Programme correctif épaule Phase 2→3 (3 séances A/B/C) |

## Conventions

- Les exercices sur VirtuaGym sont **en français** — traduire les noms avant de chercher
- `fill` ne fonctionne PAS sur les champs Nom des modals — toujours `click` puis `type`
- Ne jamais appuyer sur Entrée dans le panneau de recherche — il se ferme
- Créer les exercices personnalisés via `/activities/new` AVANT d'ouvrir le training-plan-creator
- Toujours sauvegarder avec le bouton **Sauvegarder** (haut droite) après modification
- Le programme créé appartient à « Programmes créés par moi-même » (filtre dans la liste)

## État actuel du programme épaule

Programme **"Programme correctif epaule Phase 2-3"** sauvegardé sur VirtuaGym (`plan_id=12942082`).
Appliqué via API (`bun run src/apply.ts`) — 28 exercices, 3 séances complètes avec notes.

- **Séance A** (9 exos) : Extension thoracique, Open books, Wall slides, Shoulder press, Bottoms-up KB, Serratus push-up, Face pull, Rotation externe, Bear crawl hold
- **Séance B** (9 exos) : Cross-body stretch, Etirement petit pectoral, Band pull-apart, Lat pulldown, Rowing poulie, Reverse pec fly, Prone I-Y-T-W, Cable ext rotation, Développé Pallof droite
- **Séance C** (10 exos) : Lat stretch standing droite, Extension thoracique, Wall slides foam roller, Shoulder press, Hammer Strength, Rowing horizontal, Prone trap raise Y, Rotation externe, Serratus punch, Planche latérale

**Infra API** : `src/apply.ts` pour pousser les modifs, `src/mcp/server.ts` pour le MCP (enregistré dans `~/.claude.json`).
Pour modifier le programme : éditer `src/plans/epaules.ts` puis `bun run src/apply.ts`.
