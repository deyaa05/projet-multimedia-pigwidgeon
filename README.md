# Pigwidgeon, le facteur de Poudlard

Projet de Développement Multimédia.

Expérience de réalité augmentée par webcam : Pigwidgeon, un perroquet 3D, vole au-dessus
de ta tête, se pose sur ton doigt, t'apporte une lettre de Poudlard… et prend peur si tu
fais du bruit.

## Lancer le projet

1. Servir le dossier avec un serveur local (par exemple Live Server dans VS Code).
2. Ouvrir `index.html` , cliquer sur **Démarrer** et autoriser la caméra et le micro.

## Commandes

| Action | Effet |
|---|---|
|  Pincer pouce et index | Pigwidgeon se pose sur ton doigt |
|  Coucou, paume face à la caméra (ou touche **L**) | Il va chercher ton courrier |
|  Fermer la main sur la lettre (ou **Espace**) | La lettre s'ouvre |
| **Espace** (lettre ouverte) | Recommencer |
| Bruit fort | Il prend peur et perd des plumes (plus d'une frayeur : candidature refusée) |

## Fonctionnement

Le projet suit la chaîne multimédia, de l'acquisition au rendu :

- **Acquisition** : la caméra et le micro sont capturés avec `getUserMedia`.
- **Traitement de l'image** : MediaPipe (Face Landmarker et Gesture Recognizer) détecte, dans
  le navigateur, la position de la tête, la largeur du visage, la pince et les gestes.
  Ces coordonnées d'image sont converties en positions 3D dans la scène.
- **Traitement du son** : le volume du micro est mesuré en continu (Web Audio, AnalyserNode) ;
  au-delà d'un seuil, l'oiseau prend peur.
- **Rendu 3D** : three.js affiche la webcam en fond (miroir) et le perroquet glTF animé par-dessus.
  Il suit un point d'orbite au-dessus de la tête, les plumes sont dessinées en un seul appel
  (InstancedMesh) et les textes sont rendus dans la scène (HTMLTexture, ou CanvasTexture en repli).
- **Son** : le chant de l'oiseau est synthétisé et spatialisé sur sa position ; les effets
  sonores de fin sont des fichiers MP3.
- **Logique** : une machine à états gère l'histoire du courrier
  (libre → parti → retour → lettre livrée → lettre ouverte).

Les principaux réglages (seuils, durées, distances) sont regroupés dans `js/config.js`.