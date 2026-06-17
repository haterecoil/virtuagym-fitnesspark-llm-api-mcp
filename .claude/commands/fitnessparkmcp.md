# /fitnessparkmcp — Gestion des programmes VirtuaGym

Commande pour créer, modifier et consulter les programmes d'entraînement de Morgan sur Fitness Park VirtuaGym via le navigateur headless.

---

## Setup

```bash
B="$HOME/.claude/skills/gstack/browse/dist/browse"
$B state load fitnesspark-session
$B goto "https://fitnesspark-montreuil.virtuagym.com/user/morgancebe-19ad5029/exercise/trainingplan"
# Vérifier qu'on est bien connecté (pas de redirect vers login)
$B url
```

Si session expirée (redirect login) :
```bash
$B connect   # OBLIGATOIRE — le mode headless ferme la fenêtre immédiatement
$B goto "https://fitnesspark-montreuil.virtuagym.com"
$B handoff "Session expirée. Connecte-toi puis reviens me dire 'done'."
# Attendre que l'utilisateur réponde "done"
$B resume
$B state save fitnesspark-session
```

---

## Comportements clés du site (findings)

### 1. Les exercices sont EN FRANÇAIS
La BDD VirtuaGym est localisée FR. Les noms anglais du `.md` ne matchent pas.
Chercher : "développé militaire", "tirage vertical", "rowing assis", etc.

### 2. `fill` ne fonctionne pas sur le champ Nom du modal
Toujours : `$B click @eNOM` puis `$B type "..."` (jamais `fill`).

### 3. La touche Entrée FERME le panneau de recherche
Dans le panneau de recherche d'exercices, ne jamais appuyer sur Entrée après avoir tapé.
La recherche est temps-réel : taper + attendre ~1s → les résultats apparaissent.

### 4. Naviguer hors du training-plan-creator perd les données non sauvegardées
Le creator est une SPA en mémoire. Si on clique sur "Introuvable ? Cliquez ici pour l'ajouter !", on est redirigé vers `/activities/new` et tout l'état non sauvegardé est perdu.
**Solution : créer tous les exercices personnalisés AVANT de commencer le plan.**

### 5. Les `.delete_icon` dans le DOM sont pour les JOURS d'entraînement, pas les exercices
`document.querySelectorAll('.delete_icon')` retourne les icônes de suppression des jours dans le panneau gauche. Ne pas utiliser pour supprimer un exercice.

### 6. Suppression d'exercice : options cachées
Le panneau `.options-exercises.hide` apparaît normalement au hover sur un exercice. Le bouton "Supprimer" y est logé mais déclencher l'event CSS hover via JS ne suffit pas — le framework garde l'état en interne. La suppression fonctionne mieux via un vrai hover Playwright (`$B hover @eEXERCICE`).

### 7. Filtre "Exercices créés par moi" requis pour voir les exercices personnalisés
Dans le panneau de recherche, le filtre "Liste d'exercice" doit être mis sur "Exercices créés par moi". Sinon seuls les exercices standards apparaissent.
Via JS (plus fiable que le combobox ref) :
```bash
$B js "const s=Array.from(document.querySelectorAll('select')).find(s=>s.options[0]?.text===\"Liste d'exercice\"); if(s){s.value=Array.from(s.options).find(o=>o.text.includes('créés par moi'))?.value; s.dispatchEvent(new Event('change',{bubbles:true}));}"
```

### 8. Ajouter un exercice : cliquer l'élément `.exercise_text` dans les résultats
```bash
$B js "document.querySelector('.exercise_text')?.click()"
```
Attendre ~1s après avoir tapé le nom de recherche avant de cliquer. Si le délai est trop court, le mauvais exercice est cliqué.

### 9. Les exercices dans le panneau Exercices ont la classe `.exercise-draggable`
```bash
# Lister les exercices actuellement dans le panneau
$B js "Array.from(document.querySelectorAll('.exercises-container .exercise-draggable .exercise_name')).map(e=>e.textContent.trim())"
```

### 10. `.exercise_name` dans les résultats de recherche ET dans le panneau exercices
`document.querySelectorAll('.exercise_name')` retourne des éléments des DEUX zones :
- Résultats de recherche (`.search-exercises-container`)
- Exercices ajoutés (`.exercises-container`)
Toujours filtrer par container pour éviter la confusion.

### 11. Le panneau de recherche se ferme en cliquant la croix
```bash
$B js "document.querySelector('.search-exercises-close-btn')?.click()"
```

### 12. Valeurs par défaut des exercices : 3 séries × (12, 10, 8 reps) × 30s repos
Après ajout, chaque exercice a ces valeurs par défaut. Elles doivent être modifiées manuellement.

### 13. La configuration des séries/reps est dans le panneau DROIT
Cliquer sur un exercice dans le panneau centre → le panneau droit montre :
- Radio: Basé sur la répétition / Basé sur le temps
- Tableau: nb de séries, reps(x), Repos(s)
- Boutons: Ajouter une série, Supprimer une série
- Notes (champ texte)

### 14. État des jours dans le panneau gauche
```bash
$B js "Array.from(document.querySelectorAll('li')).map(el=>el.textContent.trim()).filter(t=>t.includes('Jour'))"
```

---

## Workflow : créer un programme depuis un `.md`

### Étape 0 — Créer d'abord les exercices personnalisés
**Faire ceci AVANT d'ouvrir le training-plan-creator.**

Pour chaque exercice non trouvé dans la BDD standard :
```bash
$B goto "https://fitnesspark-montreuil.virtuagym.com/activities/new"
# Cliquer dans Nom et taper
NOM_REF=$($B snapshot -i 2>/dev/null | grep "textbox.*Nom" | grep -oP '@e\d+' | head -1)
$B click "$NOM_REF"
$B type "Nom de l'exercice"
# Passer en "Set based"
SET_REF=$($B snapshot -i 2>/dev/null | grep "Set based" | grep -oP '@e\d+' | head -1)
$B click "$SET_REF"
# Sauvegarder
SAVE_REF=$($B snapshot -C 2>/dev/null | grep "Sauvegarder l'activité" | grep -oP '@e\d+' | head -1)
$B click "$SAVE_REF"
sleep 1
# Fermer le popup de confirmation (ne pas cliquer Sauvegarder dans le popup)
CLOSE_REF=$($B snapshot -i 2>/dev/null | grep "Fermer" | grep -oP '@e\d+' | head -1)
$B click "$CLOSE_REF"
```

Script batch (16+ exercices en une fois) :
```bash
create_exercise() {
  local NAME="$1"
  $B goto "https://fitnesspark-montreuil.virtuagym.com/activities/new" 2>/dev/null
  NOM_REF=$($B snapshot -i 2>/dev/null | grep "textbox.*Nom" | grep -oP '@e\d+' | head -1)
  $B click "$NOM_REF" 2>/dev/null
  $B type "$NAME" 2>/dev/null
  SET_REF=$($B snapshot -i 2>/dev/null | grep "Set based" | grep -oP '@e\d+' | head -1)
  $B click "$SET_REF" 2>/dev/null
  SAVE_REF=$($B snapshot -C 2>/dev/null | grep "Sauvegarder l'activité" | grep -oP '@e\d+' | head -1)
  $B click "$SAVE_REF" 2>/dev/null
  sleep 1
  CLOSE_REF=$($B snapshot -i 2>/dev/null | grep "Fermer" | grep -oP '@e\d+' | head -1)
  $B click "$CLOSE_REF" 2>/dev/null
  echo "DONE: $NAME"
}
```

### Étape 1 — Créer le programme (modal Workout Information)

```bash
$B goto "https://fitnesspark-montreuil.virtuagym.com/user/morgancebe-19ad5029/exercise/training-plan-creator"
# Remplir le Nom (fill ne marche pas ici — utiliser click + type)
$B click @e13
$B type "Nom du programme"
$B select @e15 "Se muscler"
$B select @e21 "Débutant"
$B select @e28 "3 jours/semaine"
$B select @e36 "3x"
$B click @e68  # bouton Continuez
```

**Note :** Les refs du modal varient légèrement — vérifier avec `$B snapshot -i` si ça ne marche pas.

### Étape 2 — Éditeur 3 panneaux

Après Continuez, l'éditeur affiche :
- **Gauche** : Programme d'entraînement (jours + bouton + Ajouter)
- **Centre** : Exercices du jour sélectionné (+ bouton + Ajouter)
- **Droite** : Configuration de l'exercice sélectionné

Le creator crée N jours vides selon "Jours par semaine". Si le nombre est insuffisant :
```bash
# Ajouter un jour
AJOUTER_PROG=$($B snapshot -C 2>/dev/null | grep '"Ajouter"' | head -1 | grep -oP '@c\d+')
$B click "$AJOUTER_PROG"
```

### Étape 3 — Nommer les jours

```bash
# Sélectionner le jour
$B js "Array.from(document.querySelectorAll('li')).find(li=>li.textContent.trim().includes('Jour 1'))?.click()"
sleep 0.3
# Cliquer l'icône "Ajouter un nom"
$B snapshot -C 2>/dev/null | grep "Ajouter un nom" | grep -oP '@e\d+' | head -1 | xargs -I{} $B click {}
sleep 0.3
# Typer le nom
NOM=$($B snapshot -i 2>/dev/null | grep "textbox" | grep -oP '@e\d+' | head -1)
$B click "$NOM"
$B type "Séance A — Push correctif"
$B press Enter
```

### Étape 4 — Ajouter les exercices (par jour)

```bash
# 1. Sélectionner le jour
$B js "Array.from(document.querySelectorAll('li')).find(li=>li.textContent.includes('Jour 1'))?.click()"
sleep 0.3

# 2. Ouvrir le panneau de recherche (cliquer + Ajouter du panneau Exercices)
AJOUTER=$($B snapshot -C 2>/dev/null | grep '"Ajouter"' | tail -2 | head -1 | grep -oP '@c\d+')
$B click "$AJOUTER"
sleep 0.5

# 3. Activer le filtre "Exercices créés par moi" (pour les exercices perso)
$B js "const s=Array.from(document.querySelectorAll('select')).find(s=>s.options[0]?.text===\"Liste d'exercice\"); if(s){s.value=Array.from(s.options).find(o=>o.text.includes('créés par moi'))?.value; s.dispatchEvent(new Event('change',{bubbles:true}));}"
sleep 0.3

# 4. Chercher l'exercice (temps-réel, PAS de Enter)
SBOX=$($B snapshot -i 2>/dev/null | grep "textbox.*Chercher" | grep -oP '@e\d+' | head -1)
$B js "document.querySelector('input[placeholder*=\"Chercher\"]').value = ''"
$B click "$SBOX"
$B type "Extension thoracique"
sleep 1   # attendre que les résultats se chargent

# 5. Cliquer le premier résultat pour l'ajouter
$B js "document.querySelector('.search-exercises-container .exercise_text')?.click()"
sleep 0.5
```

**Pour les exercices de la BDD standard**, désactiver le filtre :
```bash
$B js "const s=Array.from(document.querySelectorAll('select')).find(s=>s.options[0]?.text===\"Liste d'exercice\"); if(s){s.value=''; s.dispatchEvent(new Event('change',{bubbles:true}));}"
```
Puis chercher "développé militaire machine", "tirage vertical", etc.

### Étape 5 — Configurer chaque exercice (séries / reps / repos)

```bash
# Cliquer sur l'exercice dans le panneau centre pour ouvrir le détail
$B js "document.querySelectorAll('.exercises-container .exercise-draggable')[0]?.click()"
sleep 0.3
# Le panneau droit affiche les champs. Modifier via snapshot -i pour trouver les refs.
$B snapshot -i -d 2  # voir les champs Reps et Repos
```

### Étape 6 — Sauvegarder

```bash
$B click @e12   # bouton bleu "Sauvegarder" en haut à droite (vérifier le ref)
# OU
$B snapshot -C | grep "Sauvegarder" | grep -v "activité\|programme" | grep -oP '@e\d+' | head -1 | xargs -I{} $B click {}
```

---

## Navigation

```
Menu gauche :
├── Mon profil          → /user/morgancebe-19ad5029/profile
├── Calendrier          → /user/morgancebe-19ad5029/exercise/planner
├── Progrès             → /user/morgancebe-19ad5029/progress
├── Plans d'entraîn.   → /user/morgancebe-19ad5029/exercise/trainingplan
│     ├── Filtres : Programme du Club / Créés par moi-même / Utilisés par moi-même
│     └── Créer        → /user/morgancebe-19ad5029/exercise/training-plan-creator
├── Nutrition
├── Défis
└── Applications mobiles
```

## Exercices personnalisés créés (programme épaule)

Tous visibles dans "Exercices créés par moi" :

| Nom créé | Séance |
|---|---|
| Extension thoracique - Rouleau | A, C |
| Open books | A |
| Wall slides | A |
| Bottoms-up KB press half-kneeling | A |
| Serratus push-up | A |
| Bear crawl hold | A |
| Cross-body stretch | B |
| Etirement petit pectoral (3 angles) | B |
| Band pull-apart supine | B |
| Prone I-Y-T-W banc incline | B |
| Cable external rotation 90-90 | B |
| Pallof press anti-rotation | B |
| Wall slides - foam roller | C |
| Hammer Strength press unilateral | C |
| Prone trap raise Y banc incline | C |
| Rotation externe banc plat ventre | C |
| Serratus punch supine | C |
| Planche laterale | C |

## Plan en cours (non sauvegardé)

Le plan "Programme correctif epaule Phase 2-3" est en cours dans le creator avec :
- Jour 1 : Séance A — Push corr (4 exercices : Extension thoracique ×2 [1 dupe], Wall slides, Open books)
- Jour 2 : Séance B — Pull domi (0 exercices)
- Jour 3 : (pas encore renommé, 0 exercices)

**Prochain travail** : rouvrir le creator, supprimer le doublon Extension thoracique dans Séance A (hover + Supprimer), renommer Jour 3, puis ajouter les exercices B et C.
