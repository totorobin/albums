# language: fr
Fonctionnalité: Affichage et tri des albums par date

  Contexte:
    Étant donné que l'application est démarrée avec les albums de test

  Scénario: Les albums du premier niveau sont triés du plus récent au plus ancien, jour compris
    Quand j'ouvre la page d'accueil
    Alors les albums affichés sont, du plus récent au plus ancien :
      | Anniversaire  |
      | Rentrée       |
      | Printemps     |
      | Famille       |
      | Date inconnue |

  Plan du scénario: La date d'un album est affichée en français
    Quand j'ouvre la page d'accueil
    Alors la carte "<album>" affiche la date "<affichage>"

    Exemples:
      | album         | affichage        |
      | Anniversaire  | 26 novembre 2024 |
      | Rentrée       | 8 novembre 2024  |
      | Printemps     | printemps 2023   |
      | Famille       | 2010             |
      | Date inconnue | Vers 2010        |

  Scénario: Les sous-albums sont triés du plus récent au plus ancien
    Quand j'ouvre l'album "Famille"
    Alors les sous-albums affichés sont, du plus récent au plus ancien :
      | Vacances         |
      | Noël             |
      | Mariage          |
      | Photos anciennes |

  Scénario: Un album dont la date est vide n'affiche pas de date
    Quand j'ouvre l'album "Famille"
    Alors la carte "Photos anciennes" n'affiche aucune date

  Plan du scénario: La date saisie est normalisée dans le fichier _info.md
    Alors le fichier _info.md de l'album "<album>" contient la date "<date>"

    Exemples:
      | album            | date       |
      | Anniversaire     | 2024-11-26 |
      | Rentrée          | 2024-11-08 |
      | Printemps        | 2023-04-P  |
      | Famille          | 2010       |
      | Famille/Vacances | 2018-07-E  |
      | Famille/Noël     | 2015-12    |
      | Famille/Mariage  | 2012-06-15 |

  Scénario: L'album affiche ses photos
    Quand j'ouvre l'album "Anniversaire"
    Alors l'album affiche 3 photos
