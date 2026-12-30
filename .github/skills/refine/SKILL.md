---
name: refine
description: Werk een idee via gezamenlijke refinement uit tot een Jira-ticket.
disable-model-invocation: true
argument-hint: Beschrijf wat er gemaakt of veranderd moet worden
---

# Refine

Werk samen met de gebruiker toe naar een ticket dat duidelijk maakt wat er
verandert, waarom dat nodig is en wanneer het af is. De ontwikkelaar die het
ticket oppakt, bepaalt de implementatie.

Schrijf in het Nederlands.

## 1. Begrijp de verandering

Bewaar de oorspronkelijke aanvraagtekst ongewijzigd voor de Jira-comment bij aanmaak.

Lees de aanvraag en onderzoek relevante code en documentatie om het huidige
gedrag, de gebruikte begrippen en bestaande functionele grenzen te begrijpen.
Zoek zelf uit wat uit de beschikbare context blijkt.

Gebruik technische bevindingen als achtergrond voor functionele voorstellen.
Onderscheid vastgesteld gedrag van aannames en wensen.
Gebruik codeonderzoek om de aanvraag te begrijpen en te controleren, niet om
aanvullende scope af te leiden uit bestaande implementatiedetails. Neem zulke
details alleen op als ze nodig zijn voor het gewenste resultaat en door de
gebruiker zijn bevestigd.

Onderzoek verder zolang dat de voorstellen inhoudelijk verbetert. De verkenning
is voldoende zodra je het doel, het relevante huidige gedrag en de belangrijkste
scopekeuzes kunt uitleggen. Technische uitwerking is daarvoor niet nodig.

## 2. Verfijn met voorstellen

Begin met een korte samenvatting van het beoogde resultaat. Bouw vervolgens
overeenstemming op met genummerde voorstellen, in plaats van een reeks open vragen.

Een voorstel bevat:
- Een concrete aanbevolen keuze over doel, gedrag of scope.
- Een korte achtergrond met de reden voor die keuze.
- Alleen bij wezenlijk andere mogelijkheden: alternatieven A, B, C.

Zet voorstellen met de grootste invloed op de rest bovenaan. Bundel keuzes zodat
de gebruiker snel kan reageren: richt op 4-10 voorstellen per ronde als er zoveel
betekenisvolle keuzes zijn. Gebruik minder zodra de resterende keuzes dat toelaten.

Een voorstel blijft open totdat de gebruiker het accepteert. Houd de nummering
stabiel en neem open voorstellen in volgende rondes opnieuw op. Verwerk
geaccepteerde keuzes als besluiten.

Interpreteer korte feedback in de context van de voorstellen. Bij een bezwaar neem
je niet aan dat latere voorstellen gelezen of geaccepteerd zijn. Vraag alleen
verduidelijking als de interpretatie doel, gedrag of scope wezenlijk kan veranderen.

Begin iedere vervolgronde met een regel:
"Besloten: ... Open: ..."

Leg in de eerste ronde deze antwoordmogelijkheden uit:

| Reactie | Betekenis |
| --- | --- |
| `akkoord` | Accepteer alle voorstellen uit deze ronde. |
| `akkoord t/m 3` | Accepteer 1-3; de rest blijft open. |
| `3b` | Accepteer eerdere voorstellen en kies alternatief B bij 3; latere voorstellen blijven open. |
| `klaar` | Rond de refinement af en toon het conceptticket. Dit geeft nog geen toestemming voor Jira-aanmaak. |

Verzamel feedback via de beschikbare vraagtool.

De gebruiker bepaalt wanneer de refinement klaar is. Na acceptatie van voorstellen
bied je de keuze tussen verder verfijnen en het concept opstellen; acceptatie
beeindigt de sessie niet automatisch.

## 3. Schrijf het conceptticket

Wanneer de gebruiker wil afronden, schrijf je:

Stem de omvang van het ticket af op de verandering. Beschrijf bij een eenvoudige
wijziging de functionele kern direct en beknopt; voeg alleen context toe die nodig
is om de verandering te begrijpen. Zet specifieke scenario's in de acceptatiecriteria
in plaats van de description ermee te vullen.

### Titel

Een korte titel die de verandering benoemt.

### Description

Een prettig leesbare schets van het probleem en het gewenste resultaat. Beschrijf
elk inhoudelijk punt eenmaal. Onderstaande aspecten zijn aandachtspunten, geen
verplichte onderdelen of afzonderlijke alinea's:
- De huidige situatie en het probleem of de aanleiding.
- Het doel en de waarde voor de betrokken gebruiker of organisatie.
- Het gewenste gedrag en de afgesproken scope.
- Relevante scopegrenzen en functionele afhankelijkheden.

Gebruik alleen tussenkoppen die de leesbaarheid verbeteren. Beschrijf vanuit het
perspectief van gebruikers en betrokkenen; maak er geen lijst van userstories van.

Neem een besproken wireframe alleen op als die helpt het gewenste gedrag te
begrijpen en overeenkomt met de besluiten.

### Acceptatiecriteria

Een zo kort mogelijke genummerde lijst met afzonderlijk toetsbare uitkomsten. Dek
het afgesproken gedrag en relevante uitzonderingen af; laat vanzelfsprekend of
ongewijzigd gedrag weg. Maak duidelijk onder welke omstandigheden het ticket af is.

Bundel varianten met hetzelfde verwachte gedrag in een criterium. Gebruik een
apart criterium voor een wezenlijk andere uitkomst of uitzondering. Een toelichting
of herformulering van de description of een bestaand criterium telt niet als nieuwe
uitkomst.

### Open punten

Bij echte resterende onzekerheden neem je deze sectie op; anders vervallen zowel
de kop als de inhoud. Onderscheid open functionele keuzes van implementatievrijheid:
die laatste hoort bij de ontwikkelaar en is geen open punt.

Als de gebruiker afrondt terwijl een functionele keuze nog openstaat, maak je die
zichtbaar in plaats van zelf een besluit te nemen.

## 4. Controleer en laat goedkeuren

Controleer het volledige concept:
- Alle geaccepteerde besluiten zijn verwerkt en spreken elkaar niet tegen.
- Beweringen over huidig gedrag passen bij de onderzochte context.
- Acceptatiecriteria zijn concreet genoeg om gereedheid vast te stellen.
- Open punten staan niet elders als vaststaand gedrag beschreven.
- De ontwikkelaar houdt vrijheid over de technische oplossing.

Houd de titel, description en acceptatiecriteria functioneel. Generieke onderdelen zoals search, thema,
frontend en BFF mogen worden genoemd als dat de scope verduidelijkt. Neem geen
codepaden, symbolen, endpoints, databasestructuren, implementatiestappen of
technische oplossingskeuzes op.

Toon het volledige concept en vraag via de beschikbare vraagtool of de gebruiker
dit ticket wil laten aanmaken of nog wil aanpassen. Bij aanpassingen toon je eerst
opnieuw het bijgewerkte concept.

## 5. Maak het Jira-ticket aan

Roep na expliciete goedkeuring van het getoonde concept `jira-ticket-create` aan.
Gebruik diens actuele overdrachtscontract; houd de acceptatiecriteria in het aparte
Jira-veld. Neem eventuele open punten op in de description.

Geef de goedgekeurde functionele inhoud door en voeg de oorspronkelijke,
ongewijzigde aanvraagtekst toe als `comment` volgens het overdrachtscontract.
Deze bronvermelding mag technische details uit de aanvraag bevatten;
onderzoeksnotities blijven buiten het ticket.

Bij ontbrekende toegang of een fout meld je wat niet gelukt is. Claim aanmaak alleen
na bevestigde Jira-output. Bij een onzekere uitkomst controleer je eerst of het
ticket bestaat voordat je opnieuw probeert, om duplicaten te voorkomen.

De sessie is afgerond wanneer het aangemaakte ticket overeenkomt met het goedgekeurde
concept en de gebruiker de ticketkey en link heeft. Als aanmaak geblokkeerd is,
lever je het goedgekeurde concept op en benoem je de blokkade.
