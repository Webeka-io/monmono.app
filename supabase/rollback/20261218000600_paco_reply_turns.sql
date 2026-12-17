-- Retour fonctionnel, sans supprimer les anciens tours, fichiers et compteurs.
-- Les déclencheurs d'effacement et la finalisation financière restent en place.
-- Couper les nouvelles offres et attendre la fin des traitements avant retrait.
update paco_voice.reply_limits set enabled=false;
