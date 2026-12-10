# language: fr
Fonctionnalité: Visualisation des photos en plein écran

  Contexte:
    Étant donné que l'application est démarrée avec les albums de test

  Scénario: Ouvrir une photo affiche la lightbox sur cette photo
    Quand j'ouvre l'album "Anniversaire"
    Et j'ouvre la photo 2
    Alors la lightbox est ouverte
    Et la photo affichée est "photo-2.png"
    Et le compteur affiche "2 / 3"

  Scénario: La flèche suivante à l'écran affiche la photo suivante
    Quand j'ouvre l'album "Anniversaire"
    Et j'ouvre la photo 1
    Et je clique sur la flèche suivante
    Alors la photo affichée est "photo-2.png"
    Et le compteur affiche "2 / 3"

  Scénario: La flèche précédente depuis la première photo affiche la dernière
    Quand j'ouvre l'album "Anniversaire"
    Et j'ouvre la photo 1
    Et je clique sur la flèche précédente
    Alors la photo affichée est "photo-3.png"
    Et le compteur affiche "3 / 3"

  Scénario: La suivante depuis la dernière photo revient à la première
    Quand j'ouvre l'album "Anniversaire"
    Et j'ouvre la photo 3
    Et je clique sur la flèche suivante
    Alors la photo affichée est "photo-1.png"
    Et le compteur affiche "1 / 3"

  Plan du scénario: Les flèches du clavier changent de photo
    Quand j'ouvre l'album "Anniversaire"
    Et j'ouvre la photo <depart>
    Et j'appuie sur la touche "<touche>"
    Alors la photo affichée est "<attendue>"

    Exemples:
      | depart | touche      | attendue    |
      | 1      | ArrowRight  | photo-2.png |
      | 2      | ArrowLeft   | photo-1.png |
      | 1      | ArrowLeft   | photo-3.png |

  Plan du scénario: Un glissement du doigt change de photo
    Quand j'ouvre l'album "Anniversaire"
    Et j'ouvre la photo <depart>
    Et je fais glisser le doigt de <distance> pixels vers la <sens>
    Alors la photo affichée est "<attendue>"

    Exemples:
      | depart | distance | sens   | attendue    |
      | 1      | 120      | gauche | photo-2.png |
      | 2      | 120      | droite | photo-1.png |
      | 1      | 120      | droite | photo-3.png |

  Scénario: Un glissement trop court ne change pas de photo
    Quand j'ouvre l'album "Anniversaire"
    Et j'ouvre la photo 1
    Et je fais glisser le doigt de 20 pixels vers la gauche
    Alors la photo affichée est "photo-1.png"
    Et le compteur affiche "1 / 3"

  Scénario: Avec une seule photo, pas de flèches et les touches sont ignorées
    Quand j'ouvre l'album "Rentrée"
    Et j'ouvre la photo 1
    Alors les flèches de navigation ne sont pas affichées
    Quand j'appuie sur la touche "ArrowRight"
    Alors la photo affichée est "photo-1.png"
    Et le compteur affiche "1 / 1"

  Scénario: La touche Échap ferme la lightbox
    Quand j'ouvre l'album "Anniversaire"
    Et j'ouvre la photo 1
    Et j'appuie sur la touche "Escape"
    Alors la lightbox est fermée

  Scénario: Le bouton de fermeture ferme la lightbox
    Quand j'ouvre l'album "Anniversaire"
    Et j'ouvre la photo 1
    Et je clique sur le bouton fermer
    Alors la lightbox est fermée
