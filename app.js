/**
 * Dish! TG — Application de pointage satellite en temps réel pour le Togo
 * Étape 1 : Carte Leaflet (Carte / Satellite / Hybride), marqueur rouge,
 *           ligne verte de visée avec flèche, choix des satellites du Togo,
 *           et calculs exacts Azimut / Élévation / Skew LNB / Distance.
 */

(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. Constantes géographiques et physiques (WGS84 & Orbite géostationnaire)
  // --------------------------------------------------------------------------
  const LOME_DEFAUT = {
    lat: 6.1375,
    lon: 1.2224,
    zoom: 12
  };

  // Paramètres de l'ellipsoïde WGS84 (en kilomètres)
  const WGS84_A = 6378.137; // Rayon équatorial terrestre
  const WGS84_E2 = 0.00669437999014; // Première excentricité au carré
  const RAYON_GEOSTATIONNAIRE = 42164.17; // Rayon de l'orbite géostationnaire depuis le centre de la Terre

  // Liste officielle des satellites principaux reçus au Togo
  const SATELLITES_TOGO = [
    {
      id: 'eutelsat-36',
      nom: 'Eutelsat 36B / 36C (36.0°E) — CANAL+ AFRIQUE',
      lon: 36.0
    },
    {
      id: 'ses-5',
      nom: 'SES 5 (5.0°E)',
      lon: 5.0
    },
    {
      id: 'eutelsat-7c',
      nom: 'Eutelsat 7C (7.0°E)',
      lon: 7.0
    },
    {
      id: 'astra-2f',
      nom: 'Astra 2F (28.2°E)',
      lon: 28.2
    },
    {
      id: 'nilesat-7w',
      nom: 'Nilesat 201 / Eutelsat 7 West A (7.0°W)',
      lon: -7.0
    },
    {
      id: 'eutelsat-16a',
      nom: 'Eutelsat 16A (16.0°E)',
      lon: 16.0
    },
    {
      id: 'intelsat-35e',
      nom: 'Intelsat 35e (34.5°W)',
      lon: -34.5
    },
    {
      id: 'amos-17',
      nom: 'Amos 17 (17.0°E)',
      lon: 17.0
    },
    {
      id: 'eutelsat-9b',
      nom: 'Eutelsat 9B (9.0°E)',
      lon: 9.0
    },
    {
      id: 'arabsat-5a',
      nom: 'Arabsat 5A (30.5°E)',
      lon: 30.5
    }
  ];

  // État courant de l'application
  const etat = {
    lat: LOME_DEFAUT.lat,
    lon: LOME_DEFAUT.lon,
    satLon: 36.0, // Eutelsat 36B/36C par défaut (Canal+ Afrique)
    coucheActive: 'hybride',
    capTelephone: null,
    capteurBoussoleActif: false,
    obstaclesActifs: false,
    hauteurAntenneM: 3,
    distanceObstacleM: 50
  };

  // Références vers les objets Leaflet
  let map = null;
  let marqueurRouge = null;
  let ligneVertePrincipale = null;
  let ligneVerteProlongement = null;
  let flecheVisee = null;
  let groupeObstaclesCarte = null;
  let couchesCarte = {};

  // Paramètres de stockage local pour l'historique des positions
  const HISTORIQUE_CLE = 'dish_tg_historique_v1';
  const HISTORIQUE_MAX = 5;

  // Références vers les éléments du DOM
  const dom = {
    coordLat: document.getElementById('coord-lat'),
    coordLon: document.getElementById('coord-lon'),
    searchForm: document.getElementById('search-form'),
    searchInput: document.getElementById('search-input'),
    searchResults: document.getElementById('search-results'),
    searchStatus: document.getElementById('search-status'),
    gpsBtn: document.getElementById('gps-btn'),
    historyContainer: document.getElementById('history-container'),
    historyList: document.getElementById('history-list'),
    clearHistoryBtn: document.getElementById('clear-history-btn'),
    satSelect: document.getElementById('satellite-select'),
    satManual: document.getElementById('satellite-manual'),
    applyManualSat: document.getElementById('apply-manual-sat'),
    activeSatLabel: document.getElementById('active-sat-label'),
    horizonWarning: document.getElementById('horizon-warning'),
    resAzimutVrai: document.getElementById('res-azimut-vrai'),
    resAzimutMag: document.getElementById('res-azimut-mag'),
    resDirection: document.getElementById('res-direction'),
    resElevation: document.getElementById('res-elevation'),
    resSkew: document.getElementById('res-skew'),
    resSkewSens: document.getElementById('res-skew-sens'),
    resDistance: document.getElementById('res-distance'),
    resDeclinaison: document.getElementById('res-declinaison'),
    resDeclinaisonLome: document.getElementById('res-declinaison-lome'),
    resCoordsDetail: document.getElementById('res-coords-detail'),
    layerButtons: document.querySelectorAll('.layer-btn'),
    hudAzimut: document.getElementById('hud-azimut'),
    hudElevation: document.getElementById('hud-elevation'),
    hudSkew: document.getElementById('hud-skew'),
    compassRose: document.getElementById('compass-rose'),
    compassNeedle: document.getElementById('compass-needle'),
    compassAzimutLabel: document.getElementById('compass-azimut-label'),
    compassSensorBtn: document.getElementById('compass-sensor-btn'),
    obstaclesBtn: document.getElementById('obstacles-btn'),
    obstaclesPanel: document.getElementById('obstacles-panel'),
    refreshOsmBtn: document.getElementById('refresh-osm-btn'),
    antennaHeightRange: document.getElementById('antenna-height-range'),
    antennaHeightVal: document.getElementById('antenna-height-val'),
    obstacleDistRange: document.getElementById('obstacle-dist-range'),
    obstacleDistVal: document.getElementById('obstacle-dist-val'),
    obstacleRuleResult: document.getElementById('obstacle-rule-result'),
    osmObstaclesStatus: document.getElementById('osm-obstacles-status'),
    osmObstaclesList: document.getElementById('osm-obstacles-list'),
    shareBtn: document.getElementById('share-btn'),
    proFeedback: document.getElementById('pro-feedback'),
    installerModeBtn: document.getElementById('installer-mode-btn'),
    installerOverlay: document.getElementById('installer-overlay'),
    closeInstallerBtn: document.getElementById('close-installer-btn'),
    instSatName: document.getElementById('inst-sat-name'),
    instAzimutVrai: document.getElementById('inst-azimut-vrai'),
    instDirection: document.getElementById('inst-direction'),
    instAzimutMag: document.getElementById('inst-azimut-mag'),
    instElevation: document.getElementById('inst-elevation'),
    instSkew: document.getElementById('inst-skew'),
    instSkewSens: document.getElementById('inst-skew-sens'),
    instCoords: document.getElementById('inst-coords'),
    instDistance: document.getElementById('inst-distance')
  };

  // --------------------------------------------------------------------------
  // 2. Fonctions utilitaires mathématiques et de formatage
  // --------------------------------------------------------------------------
  function degVersRad(deg) {
    return (deg * Math.PI) / 180;
  }

  function radVersDeg(rad) {
    return (rad * 180) / Math.PI;
  }

  function formaterLongitudeSat(satLon) {
    const absVal = Math.abs(satLon).toFixed(1);
    if (satLon >= 0) {
      return `${absVal}° E`;
    }
    return `${absVal}° W`;
  }

  function formaterLatitude(lat) {
    const dir = lat >= 0 ? 'N' : 'S';
    return `${Math.abs(lat).toFixed(4)}° ${dir}`;
  }

  function formaterLongitude(lon) {
    const dir = lon >= 0 ? 'E' : 'W';
    return `${Math.abs(lon).toFixed(4)}° ${dir}`;
  }

  /**
   * Analyse une saisie manuelle de longitude satellite (ex: "36E", "7.0W", "-7", "28.2")
   * Retourne un nombre entre -180 et 180, ou null si invalide.
   */
  function analyserLongitudeManuelle(texte) {
    if (!texte) return null;
    const nettoye = texte.trim().toUpperCase().replace(',', '.');
    const match = nettoye.match(/^([+-]?\d+(?:\.\d+)?)\s*([EW])?$/);
    if (!match) return null;

    let valeur = parseFloat(match[1]);
    const hemisphere = match[2];

    if (Number.isNaN(valeur)) return null;
    if (hemisphere === 'W') {
      valeur = -Math.abs(valeur);
    } else if (hemisphere === 'E') {
      valeur = Math.abs(valeur);
    }

    if (valeur < -180 || valeur > 180) return null;
    return valeur;
  }

  /**
   * Calcule la déclinaison magnétique pour le Togo (modèle WMM2025 calibré).
   * Valeur négative = Ouest (ex: -1.81° à Lomé en 2026, -1.10° à Dapaong).
   * Inclut la variation séculaire (~ +0.10°/an vers l'Est).
   */
  function calculerDeclinaisonMagnetique(lat, lon, dateRef) {
    const date = dateRef || new Date();
    const annee = date.getFullYear() + date.getMonth() / 12;
    const declinaisonBase =
      -1.81 +
      0.16 * (lat - LOME_DEFAUT.lat) +
      0.05 * (lon - LOME_DEFAUT.lon) +
      0.1017 * (annee - 2026.0);
    return declinaisonBase;
  }

  /**
   * Retourne la direction cardinale en français à partir de l'azimut vrai (0° - 360°).
   */
  function obtenirDirectionTexte(azimut) {
    const directions = [
      'Nord',
      'Nord-Nord-Est',
      'Nord-Est',
      'Est-Nord-Est',
      'Est',
      'Est-Sud-Est',
      'Sud-Est',
      'Sud-Sud-Est',
      'Sud',
      'Sud-Sud-Ouest',
      'Sud-Ouest',
      'Ouest-Sud-Ouest',
      'Ouest',
      'Ouest-Nord-Ouest',
      'Nord-Ouest',
      'Nord-Nord-Ouest'
    ];
    const index = Math.round(((azimut % 360) + 360) % 360 / 22.5) % 16;
    return directions[index];
  }

  // --------------------------------------------------------------------------
  // 3. Calcul exact de pointage satellite (WGS84 ECEF -> repère local ENU)
  // --------------------------------------------------------------------------
  function calculerPointageSatellite(latDeg, lonDeg, satLonDeg) {
    const phi = degVersRad(latDeg);
    const lambda = degVersRad(lonDeg);
    const lambdaSat = degVersRad(satLonDeg);

    // Coordonnées ECEF de l'observateur sur l'ellipsoïde WGS84
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);
    const N = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinPhi * sinPhi);

    const obsX = N * cosPhi * Math.cos(lambda);
    const obsY = N * cosPhi * Math.sin(lambda);
    const obsZ = N * (1 - WGS84_E2) * sinPhi;

    // Coordonnées ECEF du satellite géostationnaire (latitude 0°, rayon 42 164.17 km)
    const satX = RAYON_GEOSTATIONNAIRE * Math.cos(lambdaSat);
    const satY = RAYON_GEOSTATIONNAIRE * Math.sin(lambdaSat);
    const satZ = 0;

    // Vecteur observateur -> satellite
    const dx = satX - obsX;
    const dy = satY - obsY;
    const dz = satZ - obsZ;

    // Distance réelle en km
    const distanceKm = Math.sqrt(dx * dx + dy * dy + dz * dz);

    // Projection dans le repère local Est-Nord-Haut (ENU)
    const sinLam = Math.sin(lambda);
    const cosLam = Math.cos(lambda);

    const est = -sinLam * dx + cosLam * dy;
    const nord = -sinPhi * cosLam * dx - sinPhi * sinLam * dy + cosPhi * dz;
    const haut = cosPhi * cosLam * dx + cosPhi * sinLam * dy + sinPhi * dz;

    // Azimut vrai (degrés dans le sens horaire depuis le Nord géographique)
    const azimutVrai = (radVersDeg(Math.atan2(est, nord)) + 360) % 360;

    // Élévation au-dessus de l'horizon
    const projHorizontale = Math.sqrt(est * est + nord * nord);
    const elevation = radVersDeg(Math.atan2(haut, projHorizontale));

    // Polarisation / Skew LNB (convention Dishpointer, entre -90° et +90°)
    const deltaLon = lambdaSat - lambda;
    let skewLnb;
    if (Math.abs(phi) < 1e-7) {
      skewLnb = deltaLon >= 0 ? -90 : 90;
    } else {
      skewLnb = -radVersDeg(Math.atan(Math.sin(deltaLon) / Math.tan(phi)));
    }

    // Déclinaison magnétique et azimut magnétique
    const declinaison = calculerDeclinaisonMagnetique(latDeg, lonDeg);
    const azimutMagnetique = (azimutVrai - declinaison + 360) % 360;

    return {
      azimutVrai,
      azimutMagnetique,
      elevation,
      skewLnb,
      distanceKm,
      declinaison,
      direction: obtenirDirectionTexte(azimutVrai)
    };
  }

  /**
   * Calcule un point géographique de destination à une distance (en mètres)
   * et un cap donné (azimut vrai en degrés) sur la sphère terrestre.
   */
  function calculerPointDestination(latDeg, lonDeg, azimutDeg, distanceMetres) {
    const R = 6371000; // Rayon terrestre moyen en mètres
    const angDist = distanceMetres / R;
    const brng = degVersRad(azimutDeg);
    const lat1 = degVersRad(latDeg);
    const lon1 = degVersRad(lonDeg);

    const lat2 = Math.asin(
      Math.sin(lat1) * Math.cos(angDist) +
        Math.cos(lat1) * Math.sin(angDist) * Math.cos(brng)
    );
    const lon2 =
      lon1 +
      Math.atan2(
        Math.sin(brng) * Math.sin(angDist) * Math.cos(lat1),
        Math.cos(angDist) - Math.sin(lat1) * Math.sin(lat2)
      );

    return [radVersDeg(lat2), radVersDeg(lon2)];
  }

  // --------------------------------------------------------------------------
  // 4. Initialisation de la carte Leaflet et des couches gratuites
  // --------------------------------------------------------------------------
  function initialiserCarte() {
    map = L.map('map', {
      center: [etat.lat, etat.lon],
      zoom: LOME_DEFAUT.zoom,
      zoomControl: true
    });

    // Vue Carte : OpenStreetMap standard
    const osmStandard = L.tileLayer(
      'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
      {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap'
      }
    );

    // Vue Satellite : Esri World Imagery (gratuit, sans clé API)
    const esriSatellite = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 19,
        attribution: '&copy; Esri Satellite'
      }
    );

    // Vue Hybride : Satellite Esri + routes et noms de lieux Esri Reference
    const esriSatelliteBase = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 19,
        attribution: '&copy; Esri Satellite'
      }
    );
    const esriLabels = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 19
      }
    );
    const esriRoutes = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 19
      }
    );

    couchesCarte = {
      carte: osmStandard,
      satellite: esriSatellite,
      hybride: L.layerGroup([esriSatelliteBase, esriRoutes, esriLabels])
    };

    // Activer la vue Hybride par défaut (idéale pour repérer les toits et rues)
    couchesCarte[etat.coucheActive].addTo(map);

    // Icône personnalisée du marqueur rouge (type Dishpointer)
    const iconeRouge = L.divIcon({
      className: 'dish-marker-icon',
      iconSize: [34, 42],
      iconAnchor: [17, 40],
      html: `
        <svg width="34" height="42" viewBox="0 0 34 42" xmlns="http://www.w3.org/2000/svg">
          <path d="M17 1C8.7 1 2 7.7 2 16c0 10.5 15 24 15 24s15-13.5 15-24C32 7.7 25.3 1 17 1z"
                fill="#dc2626" stroke="#ffffff" stroke-width="2.5"/>
          <circle cx="17" cy="16" r="5.5" fill="#ffffff"/>
          <circle cx="17" cy="16" r="2.5" fill="#dc2626"/>
        </svg>
      `
    });

    // Marqueur rouge déplaçable au doigt ou à la souris
    marqueurRouge = L.marker([etat.lat, etat.lon], {
      icon: iconeRouge,
      draggable: true,
      title: 'Déplacez-moi sur votre position'
    }).addTo(map);

    // Ligne verte principale de visée (du marqueur jusqu'à la flèche)
    ligneVertePrincipale = L.polyline([], {
      color: '#22c55e',
      weight: 5,
      opacity: 0.95
    }).addTo(map);

    // Prolongement vert plus fin vers l'horizon du satellite
    ligneVerteProlongement = L.polyline([], {
      color: '#16a34a',
      weight: 3,
      opacity: 0.65,
      dashArray: '8, 6'
    }).addTo(map);

    // Marqueur flèche verte au bout de la ligne principale
    flecheVisee = L.marker([etat.lat, etat.lon], {
      interactive: false,
      icon: creerIconeFleche(0)
    }).addTo(map);

    // Groupe de calques pour les repères d'obstacles et bâtiments OSM
    groupeObstaclesCarte = L.layerGroup().addTo(map);

    // Mise à jour en temps réel pendant et après le glissement du marqueur
    marqueurRouge.on('drag', function (e) {
      const pos = e.target.getLatLng();
      definirPosition(pos.lat, pos.lng, false);
    });

    marqueurRouge.on('dragend', function (e) {
      const pos = e.target.getLatLng();
      definirPosition(pos.lat, pos.lng, false);
    });

    // Clic ou appui n'importe où sur la carte pour placer le marqueur
    map.on('click', function (e) {
      definirPosition(e.latlng.lat, e.latlng.lng, false);
    });

    // Adapter la taille de la ligne verte selon le niveau de zoom
    map.on('zoomend', function () {
      mettreAJourLigneVisee();
    });
  }

  /**
   * Crée une icône SVG de flèche verte orientée selon l'azimut vrai.
   */
  function creerIconeFleche(azimutDeg) {
    return L.divIcon({
      className: 'sightline-arrow-icon',
      iconSize: [28, 28],
      iconAnchor: [14, 14],
      html: `
        <svg width="28" height="28" viewBox="0 0 28 28"
             style="transform: rotate(${azimutDeg}deg);"
             xmlns="http://www.w3.org/2000/svg">
          <polygon points="14,2 24,23 14,18 4,23"
                   fill="#22c55e" stroke="#052e16" stroke-width="1.8" stroke-linejoin="round"/>
        </svg>
      `
    });
  }

  /**
   * Change la couche affichée (Carte / Hybride / Satellite).
   */
  function changerCoucheCarte(nomCouche) {
    if (!couchesCarte[nomCouche] || etat.coucheActive === nomCouche) return;

    map.removeLayer(couchesCarte[etat.coucheActive]);
    couchesCarte[nomCouche].addTo(map);
    etat.coucheActive = nomCouche;

    dom.layerButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.layer === nomCouche);
    });
  }

  // --------------------------------------------------------------------------
  // 5. Mise à jour de la position, de la ligne de visée et de l'interface
  // --------------------------------------------------------------------------
  function definirPosition(lat, lon, recentrerCarte) {
    etat.lat = lat;
    etat.lon = lon;

    if (marqueurRouge) {
      marqueurRouge.setLatLng([lat, lon]);
    }
    if (recentrerCarte && map) {
      map.panTo([lat, lon]);
    }

    mettreAJourTout();
  }

  function mettreAJourLigneVisee(azimutVrai) {
    if (!map || !ligneVertePrincipale || !flecheVisee) return;

    const az =
      typeof azimutVrai === 'number'
        ? azimutVrai
        : calculerPointageSatellite(etat.lat, etat.lon, etat.satLon).azimutVrai;

    // Distance proportionnelle au zoom pour que la flèche reste toujours visible à l'écran
    const zoom = map.getZoom();
    const metresParPixel =
      (40075016.686 * Math.cos(degVersRad(etat.lat))) / Math.pow(2, zoom + 8);
    const distanceFleche = Math.max(40, metresParPixel * 135);
    const distanceProlongement = Math.max(500, distanceFleche * 4);

    const pointDepart = [etat.lat, etat.lon];
    const pointFleche = calculerPointDestination(
      etat.lat,
      etat.lon,
      az,
      distanceFleche
    );
    const pointLointain = calculerPointDestination(
      etat.lat,
      etat.lon,
      az,
      distanceProlongement
    );

    ligneVertePrincipale.setLatLngs([pointDepart, pointFleche]);
    ligneVerteProlongement.setLatLngs([pointFleche, pointLointain]);
    flecheVisee.setLatLng(pointFleche);
    flecheVisee.setIcon(creerIconeFleche(az));
  }

  function mettreAJourTout() {
    const res = calculerPointageSatellite(etat.lat, etat.lon, etat.satLon);
    const declinaisonLome = calculerDeclinaisonMagnetique(
      LOME_DEFAUT.lat,
      LOME_DEFAUT.lon
    );

    // Coordonnées en haut et dans le panneau
    dom.coordLat.textContent = formaterLatitude(etat.lat);
    dom.coordLon.textContent = formaterLongitude(etat.lon);
    dom.resCoordsDetail.textContent = `${etat.lat.toFixed(5)}, ${etat.lon.toFixed(5)}`;

    // Badge du satellite actif
    dom.activeSatLabel.textContent = formaterLongitudeSat(etat.satLon);

    // Gros chiffres temps réel (panneau + HUD sur la carte)
    dom.resAzimutVrai.textContent = `${res.azimutVrai.toFixed(1)}°`;
    dom.resAzimutMag.textContent = `${res.azimutMagnetique.toFixed(1)}°`;
    dom.resDirection.textContent = res.direction;
    dom.resElevation.textContent = `${res.elevation.toFixed(1)}°`;

    const skewSigne = res.skewLnb > 0 ? `+${res.skewLnb.toFixed(1)}` : res.skewLnb.toFixed(1);
    dom.resSkew.textContent = `${skewSigne}°`;

    if (dom.hudAzimut) dom.hudAzimut.textContent = `${res.azimutVrai.toFixed(1)}°`;
    if (dom.hudElevation) dom.hudElevation.textContent = `${res.elevation.toFixed(1)}°`;
    if (dom.hudSkew) dom.hudSkew.textContent = `${skewSigne}°`;
    let skewTexte;
    if (Math.abs(res.skewLnb) < 0.2) {
      skewTexte = 'Tête LNB droite (0°)';
    } else if (res.skewLnb < 0) {
      skewTexte = 'Anti-horaire (vu de derrière)';
    } else {
      skewTexte = 'Horaire (vu de derrière)';
    }
    dom.resSkewSens.textContent = skewTexte;

    // Distance formatée avec séparateur d'espaces (ex: 37 845 km)
    const distArrondie = Math.round(res.distanceKm).toLocaleString('fr-FR');
    dom.resDistance.textContent = `${distArrondie} km`;

    // Déclinaison magnétique locale et référence Lomé
    const sensDecl = res.declinaison < 0 ? 'Ouest' : 'Est';
    dom.resDeclinaison.textContent = `${res.declinaison.toFixed(2)}° (${sensDecl})`;

    const sensLome = declinaisonLome < 0 ? 'Ouest' : 'Est';
    dom.resDeclinaisonLome.textContent = `${declinaisonLome.toFixed(2)}° (${sensLome})`;

    // Alerte si satellite sous l'horizon
    if (res.elevation <= 0) {
      dom.horizonWarning.classList.remove('hidden');
    } else {
      dom.horizonWarning.classList.add('hidden');
    }

    // Actualiser la ligne verte sur la carte et les Outils Pro
    mettreAJourLigneVisee(res.azimutVrai);
    mettreAJourBoussole(res);
    mettreAJourModeInstallateur(res, skewSigne, skewTexte, distArrondie);
    mettreAJourRegleObstacles(res);
    if (etat.obstaclesActifs) {
      dessinerReperesObstaclesCarte(res);
    }
  }

  // --------------------------------------------------------------------------
  // 6. Initialisation du menu des satellites et des événements UI
  // --------------------------------------------------------------------------
  function initialiserSatellites() {
    SATELLITES_TOGO.forEach((sat) => {
      const option = document.createElement('option');
      option.value = String(sat.lon);
      option.textContent = sat.nom;
      dom.satSelect.appendChild(option);
    });

    const optionManuel = document.createElement('option');
    optionManuel.value = 'manuel';
    optionManuel.textContent = '⚙️ Longitude personnalisée (saisie manuelle)';
    dom.satSelect.appendChild(optionManuel);

    // Sélectionner Eutelsat 36B / 36C (Canal+ Afrique) par défaut
    dom.satSelect.value = '36';
    dom.satManual.value = '36.0';

    dom.satSelect.addEventListener('change', function () {
      if (this.value === 'manuel') {
        dom.satManual.focus();
        return;
      }
      const lonChoisie = parseFloat(this.value);
      if (!Number.isNaN(lonChoisie)) {
        etat.satLon = lonChoisie;
        dom.satManual.value = lonChoisie.toFixed(1);
        mettreAJourTout();
      }
    });

    function appliquerSatelliteManuel() {
      const lon = analyserLongitudeManuelle(dom.satManual.value);
      if (lon === null) {
        alert(
          'Longitude invalide. Entrez une valeur entre -180 et 180 (ex: 36.0, 7W, -7.0).'
        );
        return;
      }
      etat.satLon = lon;

      // Synchroniser la liste déroulante si la longitude correspond à un satellite connu
      const matchSat = SATELLITES_TOGO.find((s) => Math.abs(s.lon - lon) < 0.01);
      dom.satSelect.value = matchSat ? String(matchSat.lon) : 'manuel';
      mettreAJourTout();
    }

    dom.applyManualSat.addEventListener('click', appliquerSatelliteManuel);
    dom.satManual.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        appliquerSatelliteManuel();
      }
    });
  }

  function initialiserBoutonsCouches() {
    dom.layerButtons.forEach((btn) => {
      btn.addEventListener('click', function () {
        changerCoucheCarte(this.dataset.layer);
      });
    });
  }

  // --------------------------------------------------------------------------
  // 7. Recherche Nominatim (Togo), GPS temps réel et Historique (5 max)
  // --------------------------------------------------------------------------
  let minuteurRecherche = null;
  let controleurRequete = null;

  function afficherStatutRecherche(message, estErreur) {
    if (!message) {
      dom.searchStatus.textContent = '';
      dom.searchStatus.classList.add('hidden');
      dom.searchStatus.classList.remove('error');
      return;
    }
    dom.searchStatus.textContent = message;
    dom.searchStatus.classList.remove('hidden');
    dom.searchStatus.classList.toggle('error', Boolean(estErreur));
  }

  function chargerHistorique() {
    try {
      const brut = localStorage.getItem(HISTORIQUE_CLE);
      const liste = brut ? JSON.parse(brut) : [];
      return Array.isArray(liste) ? liste : [];
    } catch (_e) {
      return [];
    }
  }

  function sauvegarderHistorique(liste) {
    try {
      localStorage.setItem(HISTORIQUE_CLE, JSON.stringify(liste));
    } catch (_e) {
      // Ignorer si le stockage local est bloqué (navigation privée)
    }
  }

  function ajouterHistorique(nom, lat, lon) {
    const liste = chargerHistorique();
    // Éviter les doublons très proches (~20 mètres)
    const filtree = liste.filter(
      (item) =>
        Math.abs(item.lat - lat) > 0.0002 || Math.abs(item.lon - lon) > 0.0002
    );
    filtree.unshift({
      nom: nom.trim() || `${lat.toFixed(4)}, ${lon.toFixed(4)}`,
      lat: Number(lat.toFixed(6)),
      lon: Number(lon.toFixed(6))
    });
    const tronquee = filtree.slice(0, HISTORIQUE_MAX);
    sauvegarderHistorique(tronquee);
    afficherHistorique();
  }

  function afficherHistorique() {
    const liste = chargerHistorique();
    dom.historyList.innerHTML = '';

    if (liste.length === 0) {
      dom.historyContainer.classList.add('hidden');
      return;
    }

    dom.historyContainer.classList.remove('hidden');
    liste.forEach((item) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'history-chip';
      btn.textContent = item.nom;
      btn.title = `${item.nom} (${item.lat.toFixed(4)}, ${item.lon.toFixed(4)})`;
      btn.addEventListener('click', function () {
        definirPosition(item.lat, item.lon, false);
        if (map) {
          map.setView([item.lat, item.lon], Math.max(map.getZoom(), 15));
        }
        afficherStatutRecherche(`Position chargée : ${item.nom}`, false);
      });
      li.appendChild(btn);
      dom.historyList.appendChild(li);
    });
  }

  function formaterNomCourtNominatim(resultat) {
    const addr = resultat.address || {};
    const principal =
      addr.suburb ||
      addr.neighbourhood ||
      addr.quarter ||
      addr.city_district ||
      addr.town ||
      addr.city ||
      addr.village ||
      resultat.name ||
      resultat.display_name.split(',')[0];
    const ville = addr.city || addr.town || addr.state || 'Togo';
    if (principal && ville && principal !== ville) {
      return `${principal}, ${ville}`;
    }
    return principal || 'Lieu au Togo';
  }

  function afficherResultatsNominatim(resultats) {
    dom.searchResults.innerHTML = '';

    if (!resultats || resultats.length === 0) {
      dom.searchResults.classList.add('hidden');
      afficherStatutRecherche(
        'Aucun lieu trouvé au Togo. Essayez un quartier ou une ville (ex: Agoè, Kara).',
        true
      );
      return;
    }

    resultats.forEach((item) => {
      const lat = parseFloat(item.lat);
      const lon = parseFloat(item.lon);
      if (Number.isNaN(lat) || Number.isNaN(lon)) return;

      const nomCourt = formaterNomCourtNominatim(item);
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'search-result-item';

      const titre = document.createElement('span');
      titre.className = 'search-result-title';
      titre.textContent = nomCourt;

      const sousTitre = document.createElement('span');
      sousTitre.className = 'search-result-sub';
      sousTitre.textContent = item.display_name;

      btn.appendChild(titre);
      btn.appendChild(sousTitre);

      btn.addEventListener('click', function () {
        dom.searchInput.value = nomCourt;
        dom.searchResults.classList.add('hidden');
        definirPosition(lat, lon, false);
        if (map) {
          map.setView([lat, lon], 16);
        }
        ajouterHistorique(nomCourt, lat, lon);
        afficherStatutRecherche(`Centré sur : ${nomCourt}`, false);
      });

      li.appendChild(btn);
      dom.searchResults.appendChild(li);
    });

    dom.searchResults.classList.remove('hidden');
  }

  async function rechercherAdresseTogo(requete) {
    const texte = requete.trim();
    if (texte.length < 2) {
      dom.searchResults.classList.add('hidden');
      afficherStatutRecherche('', false);
      return;
    }

    if (controleurRequete) {
      controleurRequete.abort();
    }
    controleurRequete = new AbortController();

    afficherStatutRecherche('Recherche au Togo en cours...', false);

    try {
      const url = new URL('https://nominatim.openstreetmap.org/search');
      url.searchParams.set('format', 'jsonv2');
      url.searchParams.set('countrycodes', 'tg');
      url.searchParams.set('limit', '6');
      url.searchParams.set('addressdetails', '1');
      url.searchParams.set('accept-language', 'fr');
      url.searchParams.set('q', texte);

      const reponse = await fetch(url.toString(), {
        signal: controleurRequete.signal,
        headers: {
          Accept: 'application/json'
        }
      });

      if (!reponse.ok) {
        throw new Error(`Erreur HTTP ${reponse.status}`);
      }

      const donnees = await reponse.json();
      afficherStatutRecherche('', false);
      afficherResultatsNominatim(donnees);
    } catch (erreur) {
      if (erreur.name === 'AbortError') return;
      dom.searchResults.classList.add('hidden');
      afficherStatutRecherche(
        'Impossible de joindre Nominatim. Vérifiez votre connexion internet.',
        true
      );
    }
  }

  function utiliserPositionGPS() {
    if (!('geolocation' in navigator)) {
      afficherStatutRecherche(
        'La géolocalisation GPS n’est pas supportée par ce navigateur.',
        true
      );
      return;
    }

    dom.gpsBtn.disabled = true;
    dom.gpsBtn.textContent = '📡 GPS...';
    afficherStatutRecherche('Acquisition de votre position GPS...', false);

    navigator.geolocation.getCurrentPosition(
      function (position) {
        const lat = position.coords.latitude;
        const lon = position.coords.longitude;
        const precision = Math.round(position.coords.accuracy || 0);

        definirPosition(lat, lon, false);
        if (map) {
          map.setView([lat, lon], 17);
        }

        const labelGps = `GPS (${lat.toFixed(4)}, ${lon.toFixed(4)})`;
        ajouterHistorique(labelGps, lat, lon);
        afficherStatutRecherche(
          `Position GPS trouvée (précision ±${precision} m).`,
          false
        );

        dom.gpsBtn.disabled = false;
        dom.gpsBtn.textContent = '📍 GPS';
      },
      function (erreur) {
        let msg = 'Impossible d’obtenir votre position GPS.';
        if (erreur.code === 1) {
          msg =
            'Accès GPS refusé. Autorisez la localisation dans votre navigateur.';
        } else if (erreur.code === 2) {
          msg = 'Signal GPS indisponible. Sortez à l’extérieur et réessayez.';
        } else if (erreur.code === 3) {
          msg = 'Délai GPS dépassé. Réessayez dans un endroit dégagé.';
        }
        afficherStatutRecherche(msg, true);
        dom.gpsBtn.disabled = false;
        dom.gpsBtn.textContent = '📍 GPS';
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0
      }
    );
  }

  function initialiserRechercheEtGPS() {
    // Recherche en temps réel pendant la frappe (délai 450 ms pour respecter Nominatim)
    dom.searchInput.addEventListener('input', function () {
      clearTimeout(minuteurRecherche);
      const valeur = this.value;
      if (valeur.trim().length < 2) {
        dom.searchResults.classList.add('hidden');
        afficherStatutRecherche('', false);
        return;
      }
      minuteurRecherche = setTimeout(function () {
        rechercherAdresseTogo(valeur);
      }, 450);
    });

    // Recherche immédiate quand on appuie sur Entrée ou sur la loupe
    dom.searchForm.addEventListener('submit', function (e) {
      e.preventDefault();
      clearTimeout(minuteurRecherche);
      rechercherAdresseTogo(dom.searchInput.value);
    });

    // Fermer la liste déroulante si on clique ailleurs
    document.addEventListener('click', function (e) {
      if (!dom.searchForm.contains(e.target)) {
        dom.searchResults.classList.add('hidden');
      }
    });

    dom.gpsBtn.addEventListener('click', utiliserPositionGPS);

    dom.clearHistoryBtn.addEventListener('click', function () {
      sauvegarderHistorique([]);
      afficherHistorique();
    });

    afficherHistorique();
  }

  // --------------------------------------------------------------------------
  // 8. Outils Pro : Boussole, Obstacles (Règle + OSM), Partage, Mode Installateur
  // --------------------------------------------------------------------------
  function afficherFeedbackPro(message, estErreur) {
    if (!message) {
      dom.proFeedback.classList.add('hidden');
      dom.proFeedback.textContent = '';
      return;
    }
    dom.proFeedback.textContent = message;
    dom.proFeedback.classList.remove('hidden');
    dom.proFeedback.classList.toggle('error', Boolean(estErreur));
  }

  // --- 8.1 Boussole interactive ---
  function mettreAJourBoussole(res) {
    const calcul =
      res || calculerPointageSatellite(etat.lat, etat.lon, etat.satLon);
    const decalageCap =
      etat.capteurBoussoleActif && etat.capTelephone !== null
        ? etat.capTelephone
        : 0;

    // La rose pivote selon l'orientation du téléphone (si capteur actif)
    if (dom.compassRose) {
      dom.compassRose.setAttribute(
        'transform',
        `rotate(${-decalageCap} 90 90)`
      );
    }

    // L'aiguille verte pointe vers l'azimut du satellite
    if (dom.compassNeedle) {
      const angleAiguille = calcul.azimutVrai - decalageCap;
      dom.compassNeedle.setAttribute(
        'transform',
        `rotate(${angleAiguille} 90 90)`
      );
    }

    if (dom.compassAzimutLabel) {
      dom.compassAzimutLabel.textContent = `${calcul.azimutVrai.toFixed(1)}° (${calcul.direction})`;
    }
  }

  function gererOrientationTelephone(event) {
    let cap = null;
    if (typeof event.webkitCompassHeading === 'number') {
      cap = event.webkitCompassHeading;
    } else if (event.alpha !== null) {
      cap = (360 - event.alpha) % 360;
    }
    if (cap !== null && !Number.isNaN(cap)) {
      etat.capTelephone = cap;
      mettreAJourBoussole();
    }
  }

  async function basculerCapteurBoussole() {
    if (etat.capteurBoussoleActif) {
      etat.capteurBoussoleActif = false;
      etat.capTelephone = null;
      window.removeEventListener('deviceorientationabsolute', gererOrientationTelephone);
      window.removeEventListener('deviceorientation', gererOrientationTelephone);
      dom.compassSensorBtn.classList.remove('active');
      dom.compassSensorBtn.textContent = '🧭 Activer capteur téléphone';
      mettreAJourBoussole();
      return;
    }

    // Permission spécifique requise sur iOS 13+
    if (
      typeof DeviceOrientationEvent !== 'undefined' &&
      typeof DeviceOrientationEvent.requestPermission === 'function'
    ) {
      try {
        const permission = await DeviceOrientationEvent.requestPermission();
        if (permission !== 'granted') {
          afficherFeedbackPro(
            'Permission boussole refusée sur cet appareil.',
            true
          );
          return;
        }
      } catch (_e) {
        afficherFeedbackPro(
          'Impossible d’activer le capteur boussole.',
          true
        );
        return;
      }
    }

    if (!('DeviceOrientationEvent' in window)) {
      afficherFeedbackPro(
        'Capteur magnétique non disponible sur ce navigateur.',
        true
      );
      return;
    }

    etat.capteurBoussoleActif = true;
    window.addEventListener('deviceorientationabsolute', gererOrientationTelephone);
    window.addEventListener('deviceorientation', gererOrientationTelephone);
    dom.compassSensorBtn.classList.add('active');
    dom.compassSensorBtn.textContent = '🧭 Capteur téléphone actif';
    afficherFeedbackPro('', false);
  }

  // --- 8.2 Outil "Voir les obstacles" (Règle + Overpass API OSM gratuite) ---
  let dernieresDonneesOsm = [];

  function calculerHauteurMaxObstacle(distanceM, elevationDeg, hauteurAntenneM) {
    if (elevationDeg <= 0) return 0;
    return hauteurAntenneM + distanceM * Math.tan(degVersRad(elevationDeg));
  }

  function mettreAJourRegleObstacles(res) {
    const calcul =
      res || calculerPointageSatellite(etat.lat, etat.lon, etat.satLon);
    const hAntenne = etat.hauteurAntenneM;
    const dist = etat.distanceObstacleM;

    dom.antennaHeightVal.textContent = `${hAntenne} m`;
    dom.obstacleDistVal.textContent = `${dist} m`;

    if (calcul.elevation <= 0) {
      dom.obstacleRuleResult.innerHTML =
        'Satellite sous l’horizon : aucun dégagement possible.';
      return;
    }

    const hMax = calculerHauteurMaxObstacle(dist, calcul.elevation, hAntenne);
    dom.obstacleRuleResult.innerHTML = `À <strong>${dist} m</strong> devant la parabole, un bâtiment ou arbre ne doit pas dépasser <strong>${hMax.toFixed(1)} m</strong> de haut.`;
  }

  function calculerDistanceEtCap(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const phi1 = degVersRad(lat1);
    const phi2 = degVersRad(lat2);
    const dPhi = degVersRad(lat2 - lat1);
    const dLam = degVersRad(lon2 - lon1);

    const a =
      Math.sin(dPhi / 2) * Math.sin(dPhi / 2) +
      Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLam / 2) * Math.sin(dLam / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distance = R * c;

    const y = Math.sin(dLam) * Math.cos(phi2);
    const x =
      Math.cos(phi1) * Math.sin(phi2) -
      Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLam);
    const cap = (radVersDeg(Math.atan2(y, x)) + 360) % 360;

    return { distance, cap };
  }

  function differenceAngleDeg(a, b) {
    let diff = ((a - b + 540) % 360) - 180;
    return Math.abs(diff);
  }

  function dessinerReperesObstaclesCarte(res) {
    if (!groupeObstaclesCarte) return;
    groupeObstaclesCarte.clearLayers();
    if (!etat.obstaclesActifs) return;

    const calcul =
      res || calculerPointageSatellite(etat.lat, etat.lon, etat.satLon);
    if (calcul.elevation <= 0) return;

    // Repères de distance sur la ligne verte : 15m, 30m, 50m, 100m, 150m
    const paliers = [15, 30, 50, 100, 150];
    paliers.forEach((d) => {
      const pt = calculerPointDestination(
        etat.lat,
        etat.lon,
        calcul.azimutVrai,
        d
      );
      const hMax = calculerHauteurMaxObstacle(
        d,
        calcul.elevation,
        etat.hauteurAntenneM
      );
      const badge = L.divIcon({
        className: 'obstacle-map-badge-wrap',
        iconSize: [96, 22],
        iconAnchor: [48, 11],
        html: `<div class="obstacle-map-badge">${d}m → max ${hMax.toFixed(0)}m</div>`
      });
      L.marker(pt, { icon: badge, interactive: false }).addTo(
        groupeObstaclesCarte
      );
    });

    // Afficher aussi les bâtiments/arbres OSM détectés dans le cône de visée
    dernieresDonneesOsm.forEach((obs) => {
      const couleur = obs.bloque ? '#dc2626' : '#f59e0b';
      L.circleMarker([obs.lat, obs.lon], {
        radius: 6,
        color: '#ffffff',
        weight: 1.5,
        fillColor: couleur,
        fillOpacity: 0.9
      })
        .bindPopup(
          `<strong>${obs.label}</strong><br>Distance : ${Math.round(obs.distance)} m<br>${obs.infoHauteur}`
        )
        .addTo(groupeObstaclesCarte);
    });
  }

  function estimerHauteurOsm(tags) {
    if (!tags) return null;
    if (tags.height) {
      const h = parseFloat(String(tags.height).replace(',', '.'));
      if (!Number.isNaN(h)) return h;
    }
    if (tags['building:levels']) {
      const niveaux = parseFloat(String(tags['building:levels']));
      if (!Number.isNaN(niveaux)) return niveaux * 3.2;
    }
    return null;
  }

  async function scannerObstaclesOSM() {
    const calcul = calculerPointageSatellite(etat.lat, etat.lon, etat.satLon);
    dom.osmObstaclesStatus.textContent =
      'Analyse des bâtiments et arbres OpenStreetMap en cours...';
    dom.osmObstaclesList.innerHTML = '';

    const requeteOverpass = `
      [out:json][timeout:10];
      (
        way["building"](around:160,${etat.lat},${etat.lon});
        node["natural"="tree"](around:160,${etat.lat},${etat.lon});
        way["natural"="wood"](around:160,${etat.lat},${etat.lon});
        way["landuse"="forest"](around:160,${etat.lat},${etat.lon});
      );
      out center tags;
    `;

    try {
      const reponse = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8'
        },
        body: 'data=' + encodeURIComponent(requeteOverpass)
      });

      if (!reponse.ok) {
        throw new Error(`HTTP ${reponse.status}`);
      }

      const json = await reponse.json();
      const elements = Array.isArray(json.elements) ? json.elements : [];

      const dansAxe = [];
      elements.forEach((el) => {
        const ptLat = el.lat !== undefined ? el.lat : el.center && el.center.lat;
        const ptLon = el.lon !== undefined ? el.lon : el.center && el.center.lon;
        if (typeof ptLat !== 'number' || typeof ptLon !== 'number') return;

        const { distance, cap } = calculerDistanceEtCap(
          etat.lat,
          etat.lon,
          ptLat,
          ptLon
        );
        if (distance < 3 || distance > 160) return;

        // Garder les obstacles dans un cône de ±22° autour de la ligne verte
        if (differenceAngleDeg(cap, calcul.azimutVrai) > 22) return;

        const tags = el.tags || {};
        const estArbre =
          tags.natural === 'tree' ||
          tags.natural === 'wood' ||
          tags.landuse === 'forest';
        const label = tags.name
          ? tags.name
          : estArbre
            ? 'Arbre / Zone boisée'
            : 'Bâtiment';

        const hEstimee = estimerHauteurOsm(tags);
        const hMax = calculerHauteurMaxObstacle(
          distance,
          calcul.elevation,
          etat.hauteurAntenneM
        );
        const bloque = hEstimee !== null && hEstimee > hMax;
        const infoHauteur =
          hEstimee !== null
            ? `Hauteur ~${hEstimee.toFixed(1)} m (max ${hMax.toFixed(1)} m)`
            : `Hauteur max autorisée : ${hMax.toFixed(1)} m`;

        dansAxe.push({
          lat: ptLat,
          lon: ptLon,
          distance,
          label,
          hEstimee,
          hMax,
          bloque,
          infoHauteur
        });
      });

      dansAxe.sort((a, b) => a.distance - b.distance);
      dernieresDonneesOsm = dansAxe.slice(0, 12);

      if (dernieresDonneesOsm.length === 0) {
        dom.osmObstaclesStatus.textContent =
          'Aucun bâtiment ou arbre répertorié dans OSM dans cette direction (160 m). Vérifiez visuellement sur la vue Satellite.';
      } else {
        dom.osmObstaclesStatus.textContent = `${dernieresDonneesOsm.length} élément(s) OSM trouvé(s) dans l'axe du satellite :`;
        dernieresDonneesOsm.forEach((obs) => {
          const li = document.createElement('li');
          li.className = `osm-obstacle-item ${obs.bloque ? 'risque' : 'ok'}`;

          const gauche = document.createElement('span');
          gauche.textContent = `${obs.label} (${Math.round(obs.distance)} m)`;

          const droite = document.createElement('strong');
          droite.textContent = obs.bloque
            ? `⚠️ ${obs.infoHauteur}`
            : obs.infoHauteur;

          li.appendChild(gauche);
          li.appendChild(droite);
          dom.osmObstaclesList.appendChild(li);
        });
      }

      dessinerReperesObstaclesCarte(calcul);
    } catch (_err) {
      dom.osmObstaclesStatus.textContent =
        'Serveur OSM Overpass occupé ou hors ligne. Utilisez la règle ci-dessus et les repères verts sur la carte.';
    }
  }

  function basculerOutilObstacles() {
    etat.obstaclesActifs = !etat.obstaclesActifs;
    dom.obstaclesBtn.classList.toggle('active', etat.obstaclesActifs);
    dom.obstaclesPanel.classList.toggle('hidden', !etat.obstaclesActifs);

    if (etat.obstaclesActifs) {
      const calcul = calculerPointageSatellite(etat.lat, etat.lon, etat.satLon);
      mettreAJourRegleObstacles(calcul);
      dessinerReperesObstaclesCarte(calcul);
      scannerObstaclesOSM();
    } else if (groupeObstaclesCarte) {
      groupeObstaclesCarte.clearLayers();
    }
  }

  // --- 8.3 Partage de position par lien URL ---
  function lireParametresURL() {
    const params = new URLSearchParams(window.location.search);
    const latParam = parseFloat(params.get('lat'));
    const lonParam = parseFloat(params.get('lon'));
    const satParam = parseFloat(params.get('sat'));

    if (
      !Number.isNaN(latParam) &&
      !Number.isNaN(lonParam) &&
      latParam >= -90 &&
      latParam <= 90 &&
      lonParam >= -180 &&
      lonParam <= 180
    ) {
      etat.lat = latParam;
      etat.lon = lonParam;
    }

    if (!Number.isNaN(satParam) && satParam >= -180 && satParam <= 180) {
      etat.satLon = satParam;
    }
  }

  async function partagerPosition() {
    const url = new URL(window.location.href);
    url.searchParams.set('lat', etat.lat.toFixed(5));
    url.searchParams.set('lon', etat.lon.toFixed(5));
    url.searchParams.set('sat', etat.satLon.toFixed(1));
    const lien = url.toString();

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(lien);
        afficherFeedbackPro(
          '✅ Lien copié ! Envoyez-le par WhatsApp ou SMS.',
          false
        );
        return;
      }
    } catch (_e) {
      // Fallback ci-dessous
    }

    window.prompt('Copiez ce lien de pointage Dish! TG :', lien);
  }

  // --- 8.4 Mode installateur (plein écran gros chiffres au soleil) ---
  function obtenirNomSatelliteActif() {
    const match = SATELLITES_TOGO.find(
      (s) => Math.abs(s.lon - etat.satLon) < 0.01
    );
    return match
      ? match.nom
      : `Satellite personnalisé (${formaterLongitudeSat(etat.satLon)})`;
  }

  function mettreAJourModeInstallateur(res, skewSigne, skewTexte, distArrondie) {
    if (!dom.instAzimutVrai) return;
    dom.instSatName.textContent = obtenirNomSatelliteActif();
    dom.instAzimutVrai.textContent = `${res.azimutVrai.toFixed(1)}°`;
    dom.instDirection.textContent = res.direction;
    dom.instAzimutMag.textContent = `${res.azimutMagnetique.toFixed(1)}°`;
    dom.instElevation.textContent = `${res.elevation.toFixed(1)}°`;
    dom.instSkew.textContent = `${skewSigne}°`;
    dom.instSkewSens.textContent = skewTexte;
    dom.instCoords.textContent = `Position : ${formaterLatitude(etat.lat)}, ${formaterLongitude(etat.lon)}`;
    dom.instDistance.textContent = `Distance : ${distArrondie} km`;
  }

  function initialiserOutilsPro() {
    dom.compassSensorBtn.addEventListener('click', basculerCapteurBoussole);
    dom.obstaclesBtn.addEventListener('click', basculerOutilObstacles);
    dom.refreshOsmBtn.addEventListener('click', scannerObstaclesOSM);

    dom.antennaHeightRange.addEventListener('input', function () {
      etat.hauteurAntenneM = parseFloat(this.value) || 3;
      const calcul = calculerPointageSatellite(etat.lat, etat.lon, etat.satLon);
      mettreAJourRegleObstacles(calcul);
      if (etat.obstaclesActifs) {
        dessinerReperesObstaclesCarte(calcul);
      }
    });

    dom.obstacleDistRange.addEventListener('input', function () {
      etat.distanceObstacleM = parseFloat(this.value) || 50;
      const calcul = calculerPointageSatellite(etat.lat, etat.lon, etat.satLon);
      mettreAJourRegleObstacles(calcul);
    });

    dom.shareBtn.addEventListener('click', partagerPosition);

    dom.installerModeBtn.addEventListener('click', function () {
      dom.installerOverlay.classList.remove('hidden');
    });

    dom.closeInstallerBtn.addEventListener('click', function () {
      dom.installerOverlay.classList.add('hidden');
    });
  }

  // --------------------------------------------------------------------------
  // 9. Démarrage de l'application
  // --------------------------------------------------------------------------
  document.addEventListener('DOMContentLoaded', function () {
    lireParametresURL();
    initialiserSatellites();

    // Synchroniser le sélecteur satellite si un paramètre URL ?sat= a été chargé
    const matchSatUrl = SATELLITES_TOGO.find(
      (s) => Math.abs(s.lon - etat.satLon) < 0.01
    );
    dom.satSelect.value = matchSatUrl ? String(matchSatUrl.lon) : 'manuel';
    dom.satManual.value = etat.satLon.toFixed(1);

    initialiserBoutonsCouches();
    initialiserRechercheEtGPS();
    initialiserOutilsPro();
    initialiserCarte();

    // Zoomer plus près si la position provient d'un lien partagé (?lat=...&lon=...)
    const paramsUrl = new URLSearchParams(window.location.search);
    if (paramsUrl.has('lat') && paramsUrl.has('lon') && map) {
      map.setView([etat.lat, etat.lon], 16);
    }

    mettreAJourTout();
  });
})();
