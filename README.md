# TP1 Web temps réel - suivi de commandes en SSE

Repo git : https://github.com/Daruiii/5IWB_web-temps-reel-tp1

## Lancement

```
docker compose up --build -d
```

Ensuite aller sur http://localhost:3000

- `/` : le stock, le formulaire pour commander et les boutons expédier / livrer / annuler
- `/order.html?id=1` : le suivi d'une commande

Les données sont enregistrées avec JsonDB dans le volume docker shop-data, donc elles restent après un redémarrage. Pour repartir de zéro : `docker compose down -v`

Sans docker : `npm install` puis `npm run dev`. Pour le lint : `npm run lint` et `npm run format:check`.

Au départ il y a 2 utilisateurs (Alice id 1, Bruno id 2) et 3 produits (clavier id 1, souris id 2, écran id 3).

## API

Quand il y a une erreur le serveur renvoie `{ "error": "message" }`.

GET /api/users, GET /api/products, GET /api/orders : renvoient la liste (200)

GET /api/orders/:id : 200, 400 si l'id n'est pas un nombre, 404 si la commande n'existe pas

POST /api/orders

```json
{ "userId": 1, "productId": 2, "quantity": 3 }
```

- 201 : commande créée en preparing, le stock baisse
- 400 : champ manquant, pas un entier positif, ou json invalide
- 404 : utilisateur ou produit inconnu
- 409 : pas assez de stock

PATCH /api/orders/:id

```json
{ "status": "shipped" }
```

- 200 : ok
- 400 : statut inconnu
- 404 : commande inconnue
- 409 : changement de statut pas autorisé

Les statuts avancent un par un : preparing, shipped puis delivered, sans retour en arrière. On peut annuler (cancelled) seulement quand la commande est en preparing, et ça remet le stock. Une commande annulée reste en base.

Quand une commande passe en shipped, le serveur la met en delivered tout seul 20 s après. Si le serveur redémarre entre temps, il reprend avec le temps qu'il restait.

## SSE

GET /api/events : tous les événements de la boutique

GET /api/orders/:id/events : seulement ceux de la commande, le filtre est fait côté serveur

Les événements envoyés :

- order-created, order-status-changed, order-cancelled avec la commande
- stock-changed avec le produit (seulement sur le flux global)
- order-snapshot : l'état de la commande quand on ouvre la page de suivi
- end : la commande est livrée ou annulée, le flux s'arrête

Quand on ferme l'onglet ou qu'on change de page, la connexion se ferme et le serveur retire l'abonné de la liste.

Pour les bonus :

- B1 : chaque événement a un id et il est enregistré. A la reconnexion le navigateur envoie Last-Event-ID et le serveur renvoie seulement ce qui a été raté pour cette commande.
- B2 : après end la page ferme l'EventSource. Si le navigateur se reconnecte quand même sur une commande finie, le serveur répond 204 et il ne réessaie plus.
- B3 : le serveur envoie `retry: 5000`
- B4 : un commentaire `: ping` part toutes les 15 s, donc la connexion n'est jamais inactive 30 s

## Ce qui est fait

F1 à F10 : fait

B1, B2, B3 et B4 : fait

Il ne reste rien de pas fait.
