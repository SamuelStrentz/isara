# Dossier des exécutables

Dépose ici les APK et EXE, un sous-dossier par appli :

    telechargements/insomnia/Insomnia-1.4-setup.exe
    telechargements/scribis/Scribis-1.1.0-setup.exe
    telechargements/scribis/Scribis-1.1.0.apk

Puis indique le chemin dans `data/apps.json`, champ `fichier` de la bonne plateforme :

    { "plateforme": "Windows", "fichier": "telechargements/insomnia/Insomnia-1.4-setup.exe" }

Noms de fichiers : lettres, chiffres, points, tirets et soulignés, sans espace ni accent.

Limite GitHub : 100 Mo par fichier. Au-delà, publie le fichier dans une Release GitHub
et colle son lien https://… dans `fichier`.
