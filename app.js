/**
 * Dishpointer Togo PRO (V2) — Étape 1
 * Structure moderne 2025, Carte Leaflet + Cercle de portée + Ligne verte + Street View,
 * Champs Lat/Lon manuels, Bottom Sheet mobile et Calculs exacts Dishpointer (WGS84).
 */

(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. Constantes géographiques et catalogue initial des satellites (Togo)
  // --------------------------------------------------------------------------
  const LOME_DEFAUT = {
    lat: 6.1375,
    lon: 1.2224,
    zoom: 12
  };

  // Paramètres WGS84 et orbite géostationnaire (km)
  const WGS84_A = 6378.137;
  const WGS84_E2 = 0.00669437999014;
  const RAYON_GEO = 42164.17;

  // Satellites principaux reçus au Togo (recherche complète ajoutée en Étape 2)
  const SATELLITES_TOGO = [
    {
      id: 'eutelsat-36',
      nom: 'Eutelsat 36B / 36C (36.0°E) — CANAL+ AFRIQUE',
      lon: 36.0,
      usage: 'CANAL+ AFRIQUE (Bande Ku) — Diamètre conseillé : 60 à 80 cm'
    },
    {
      id: 'ses-5',
      nom: 'SES 5 (5.0°E) — Afrique de l’Ouest',
      lon: 5.0,
      usage: 'Chaînes africaines / TNT (Bande Ku) — Diamètre conseillé : 80 à 90 cm'
    },
    {
      id: 'eutelsat-7c',
      nom: 'Eutelsat 7C (7.0°E)',
      lon: 7.0,
      usage: 'Bouquets Afrique / Europe (Bande Ku) — Diamètre conseillé : 80 à 90 cm'
    },
    {
      id: 'astra-2f',
      nom: 'Astra 2F (28.2°E) — MultiChoice / FTA',
      lon: 28.2,
      usage: 'Bouquets anglophones (Bande Ku) — Diamètre conseillé : 80 à 100 cm'
    },
    {
      id: 'nilesat-7w',
      nom: 'Nilesat 201 / Eutelsat 7 West A (7.0°W)',
      lon: -7.0,
      usage: 'Chaînes arabes & internationales — Diamètre conseillé : 90 à 120 cm'
    },
    {
      id: 'eutelsat-16a',
      nom: 'Eutelsat 16A (16.0°E)',
      lon: 16.0,
      usage: 'Chaînes Afrique francophone — Diamètre conseillé : 80 à 100 cm'
    },
    {
      id: 'amos-17',
      nom: 'Amos 17 (17.0°E)',
      lon: 17.0,
      usage: 'Afrique subsaharienne (Ku / C) — Diamètre conseillé : 90 à 120 cm'
    },
    {
      id: 'eutelsat-9b',
      nom: 'Eutelsat 9B (9.0°E)',
      lon: 9.0,
      usage: 'Chaînes internationales (Bande Ku) — Diamètre conseillé : 90 cm'
    },
    {
      id: 'arabsat-5a',
      nom: 'Arabsat 5A (30.5°E)',
      lon: 30.5,
      usage: 'Afrique & Moyen-Orient (C / Ku) — Diamètre conseillé : 100 à 120 cm'
    },
    {
      id: 'intelsat-35e',
      nom: 'Intelsat 35e (34.5°W)',
      lon: -34.5,
      usage: 'Liaisons transatlantiques (C / Ku) — Diamètre conseillé : 120 cm+'
    }
  ];

  const etat = {
    lat: LOME_DEFAUT.lat,
    lon: LOME_DEFAUT.lon,
    satLon: 36.0,
    coucheActive: 'hybride',
    derniereMajPulse: 0,
    positionVerrouillee: true,
    gpsPrecisionM: 15,
    capTelephone: null,
    capteurActif: false,
    obstaclesActifs: false,
    hauteurAntenneM: 3,
    distanceObstacleM: 50,
    installateurGpsActif: false,
    watchIdGps: null,
    liveLat: null,
    liveLon: null,
    livePrecision: 15,
    liveLieuNom: 'Votre position',
    arCapteurActif: false,
    arCap: null,
    etapesValidees: { 1: false, 2: false, 3: false, 4: false },
    photoNom: null,
    dernierRapportTexte: ''
  };

  // Objets Leaflet
  let map = null;
  let marqueurRouge = null;
  let cerclePortee = null;
  let cerclePrecisionGps = null;
  let cercleLiveUser = null;
  let pointLiveUser = null;
  let ligneVerteLive = null;
  let ligneVerte = null;
  let flecheLigne = null;
  let etiquetteDistance = null;
  let groupeObstaclesCarte = null;
  let couchesCarte = {};

  // Références DOM
  const dom = {
    layerButtons: document.querySelectorAll('.seg-btn'),
    helpBtn: document.getElementById('help-btn'),
    helpModal: document.getElementById('help-modal'),
    closeHelpBtn: document.getElementById('close-help-btn'),
    lockPosBtn: document.getElementById('lock-pos-btn'),
    mapTipPill: document.getElementById('map-tip-pill'),
    centerMarkerBtn: document.getElementById('center-marker-btn'),
    streetviewBtn: document.getElementById('streetview-btn'),
    resultsSheet: document.getElementById('results-sheet'),
    sheetToggleBtn: document.getElementById('sheet-toggle-btn'),
    inputLat: document.getElementById('input-lat'),
    inputLon: document.getElementById('input-lon'),
    applyCoordsBtn: document.getElementById('apply-coords-btn'),
    coordsReadable: document.getElementById('coords-readable'),
    gpsBtn: document.getElementById('gps-btn'),
    addressForm: document.getElementById('address-form'),
    addressInput: document.getElementById('address-input'),
    addressSuggestions: document.getElementById('address-suggestions'),
    addressStatus: document.getElementById('address-status'),
    historyBox: document.getElementById('history-box'),
    historyList: document.getElementById('history-list'),
    clearHistoryBtn: document.getElementById('clear-history-btn'),
    satSearchInput: document.getElementById('sat-search-input'),
    satSelect: document.getElementById('satellite-select'),
    manualSatBox: document.getElementById('manual-sat-box'),
    manualSatInput: document.getElementById('manual-sat-input'),
    applyManualSatBtn: document.getElementById('apply-manual-sat-btn'),
    activeSatBadge: document.getElementById('active-sat-badge'),
    satUsageNote: document.getElementById('sat-usage-note'),
    satZoneBadge: document.getElementById('sat-zone-badge'),
    satRecoList: document.getElementById('sat-reco-list'),
    horizonAlert: document.getElementById('horizon-alert'),
    resPhrase: document.getElementById('res-phrase'),
    resAzimutVrai: document.getElementById('res-azimut-vrai'),
    resAzimutMag: document.getElementById('res-azimut-mag'),
    resDirection: document.getElementById('res-direction'),
    resElevation: document.getElementById('res-elevation'),
    resSkew: document.getElementById('res-skew'),
    resSkewSens: document.getElementById('res-skew-sens'),
    resDishSize: document.getElementById('res-dish-size'),
    resDishNote: document.getElementById('res-dish-note'),
    signalQualityTile: document.getElementById('signal-quality-tile'),
    resSignalQuality: document.getElementById('res-signal-quality'),
    resSignalNote: document.getElementById('res-signal-note'),
    lnbDesc: document.getElementById('lnb-desc'),
    lnbRotor: document.getElementById('lnb-rotor'),
    resDistance: document.getElementById('res-distance'),
    resDeclinaison: document.getElementById('res-declinaison'),
    compassSensorBtn: document.getElementById('compass-sensor-btn'),
    compassRose: document.getElementById('compass-rose'),
    compassNeedle: document.getElementById('compass-needle'),
    compassCapValue: document.getElementById('compass-cap-value'),
    obstaclesBtn: document.getElementById('obstacles-btn'),
    copySettingsBtn: document.getElementById('copy-settings-btn'),
    whatsappShareBtn: document.getElementById('whatsapp-share-btn'),
    proToast: document.getElementById('pro-toast'),
    obstaclesDrawer: document.getElementById('obstacles-drawer'),
    scanOsmBtn: document.getElementById('scan-osm-btn'),
    elevRayLine: document.getElementById('elev-ray-line'),
    elevObstLine: document.getElementById('elev-obst-line'),
    elevObstLabel: document.getElementById('elev-obst-label'),
    elevMaxLabel: document.getElementById('elev-max-label'),
    antennaHVal: document.getElementById('antenna-h-val'),
    antennaHRange: document.getElementById('antenna-h-range'),
    obstacleDVal: document.getElementById('obstacle-d-val'),
    obstacleDRange: document.getElementById('obstacle-d-range'),
    obstacleSummary: document.getElementById('obstacle-summary'),
    osmStatusText: document.getElementById('osm-status-text'),
    osmList: document.getElementById('osm-list'),
    startInstallBtn: document.getElementById('start-install-btn'),
    gpsInstallerModal: document.getElementById('gps-installer-modal'),
    gpsViewMapBtn: document.getElementById('gps-view-map-btn'),
    gpsCloseBtn: document.getElementById('gps-close-btn'),
    gpsInstSat: document.getElementById('gps-inst-sat'),
    gpsLiveBanner: document.getElementById('gps-live-banner'),
    gpsArBox: document.getElementById('gps-ar-box'),
    gpsArStatus: document.getElementById('gps-ar-status'),
    gpsArSub: document.getElementById('gps-ar-sub'),
    gpsArSensorBtn: document.getElementById('gps-ar-sensor-btn'),
    gpsInstAzimut: document.getElementById('gps-inst-azimut'),
    gpsInstDir: document.getElementById('gps-inst-dir'),
    gpsBigRose: document.getElementById('gps-big-rose'),
    gpsBigArrow: document.getElementById('gps-big-arrow'),
    gpsInstElevPhrase: document.getElementById('gps-inst-elev-phrase'),
    gpsElevFill: document.getElementById('gps-elev-fill'),
    gpsInstSkew: document.getElementById('gps-inst-skew'),
    gpsInstSkewSens: document.getElementById('gps-inst-skew-sens'),
    gpsLnbRotor: document.getElementById('gps-lnb-rotor'),
    gpsInstDist: document.getElementById('gps-inst-dist'),
    step1Btn: document.getElementById('step-1-btn'),
    step1Icon: document.getElementById('step-1-icon'),
    step1Text: document.getElementById('step-1-text'),
    step2Btn: document.getElementById('step-2-btn'),
    step2Icon: document.getElementById('step-2-icon'),
    step2Text: document.getElementById('step-2-text'),
    step3Btn: document.getElementById('step-3-btn'),
    step3Icon: document.getElementById('step-3-icon'),
    step3Text: document.getElementById('step-3-text'),
    step4Btn: document.getElementById('step-4-btn'),
    step4Icon: document.getElementById('step-4-icon'),
    step4Text: document.getElementById('step-4-text'),
    gpsPhotoInput: document.getElementById('gps-photo-input'),
    gpsPhotoPreview: document.getElementById('gps-photo-preview'),
    gpsSignalFoundBtn: document.getElementById('gps-signal-found-btn'),
    gpsReportBox: document.getElementById('gps-report-box'),
    gpsReportText: document.getElementById('gps-report-text'),
    gpsCopyReportBtn: document.getElementById('gps-copy-report-btn'),
    gpsWaReportBtn: document.getElementById('gps-wa-report-btn')
  };

  // --------------------------------------------------------------------------
  // 2. Utilitaires mathématiques et formatage
  // --------------------------------------------------------------------------
  function degVersRad(deg) {
    return (deg * Math.PI) / 180;
  }

  function radVersDeg(rad) {
    return (rad * 180) / Math.PI;
  }

  function formaterSatLon(lon) {
    return `${Math.abs(lon).toFixed(1)}° ${lon >= 0 ? 'E' : 'W'}`;
  }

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

  /**
   * Déclinaison magnétique calibrée WMM2025 pour le Togo
   * (environ -1.8° Ouest à Lomé, -1.1° Ouest à Dapaong en 2026).
   */
  function calculerDeclinaisonMagnetique(lat, lon) {
    const maintenant = new Date();
    const annee = maintenant.getFullYear() + maintenant.getMonth() / 12;
    return (
      -1.81 +
      0.16 * (lat - LOME_DEFAUT.lat) +
      0.05 * (lon - LOME_DEFAUT.lon) +
      0.1017 * (annee - 2026.0)
    );
  }

  // --------------------------------------------------------------------------
  // 3. Calculs exacts Dishpointer (WGS84 ECEF -> repère local ENU)
  // --------------------------------------------------------------------------
  function calculerPointageSatellite(latDeg, lonDeg, satLonDeg) {
    const phi = degVersRad(latDeg);
    const lambda = degVersRad(lonDeg);
    const lambdaSat = degVersRad(satLonDeg);

    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);
    const N = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinPhi * sinPhi);

    // Position observateur en ECEF
    const obsX = N * cosPhi * Math.cos(lambda);
    const obsY = N * cosPhi * Math.sin(lambda);
    const obsZ = N * (1 - WGS84_E2) * sinPhi;

    // Position satellite géostationnaire en ECEF
    const satX = RAYON_GEO * Math.cos(lambdaSat);
    const satY = RAYON_GEO * Math.sin(lambdaSat);
    const satZ = 0;

    const dx = satX - obsX;
    const dy = satY - obsY;
    const dz = satZ - obsZ;

    const distanceKm = Math.sqrt(dx * dx + dy * dy + dz * dz);

    // Projection Est-Nord-Haut (ENU)
    const sinLam = Math.sin(lambda);
    const cosLam = Math.cos(lambda);

    const est = -sinLam * dx + cosLam * dy;
    const nord = -sinPhi * cosLam * dx - sinPhi * sinLam * dy + cosPhi * dz;
    const haut = cosPhi * cosLam * dx + cosPhi * sinLam * dy + sinPhi * dz;

    const azimutVrai = (radVersDeg(Math.atan2(est, nord)) + 360) % 360;
    const projHoriz = Math.sqrt(est * est + nord * nord);
    const elevation = radVersDeg(Math.atan2(haut, projHoriz));

    // Skew LNB (convention Dishpointer : négatif = rotation anti-horaire vue de derrière)
    const deltaLon = lambdaSat - lambda;
    let skewLnb;
    if (Math.abs(phi) < 1e-7) {
      skewLnb = deltaLon >= 0 ? -90 : 90;
    } else {
      skewLnb = -radVersDeg(Math.atan(Math.sin(deltaLon) / Math.tan(phi)));
    }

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

  function calculerPointDestination(latDeg, lonDeg, azimutDeg, distanceMetres) {
    const R = 6371000;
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
  // 4. Carte Leaflet + Cercle de portée + Ligne verte avec distance & flèche
  // --------------------------------------------------------------------------
  function creerIconeFleche(azimutDeg) {
    return L.divIcon({
      className: 'pro-arrow-icon',
      iconSize: [26, 26],
      iconAnchor: [13, 13],
      html: `
        <svg width="26" height="26" viewBox="0 0 26 26"
             style="transform: rotate(${azimutDeg}deg);"
             xmlns="http://www.w3.org/2000/svg">
          <polygon points="13,2 22,22 13,17 4,22"
                   fill="#00C853" stroke="#064E3B" stroke-width="1.8" stroke-linejoin="round"/>
        </svg>
      `
    });
  }

  function initialiserCarte() {
    map = L.map('map', {
      center: [etat.lat, etat.lon],
      zoom: LOME_DEFAUT.zoom,
      zoomControl: true
    });

    const osmCarte = L.tileLayer(
      'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
      {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap'
      }
    );

    const esriSat = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 19,
        attribution: '&copy; Esri'
      }
    );

    const esriHybride = L.layerGroup([
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        { maxZoom: 19, attribution: '&copy; Esri' }
      ),
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
        { maxZoom: 19 }
      ),
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        { maxZoom: 19 }
      )
    ]);

    couchesCarte = {
      carte: osmCarte,
      satellite: esriSat,
      hybride: esriHybride
    };
    couchesCarte[etat.coucheActive].addTo(map);

    // Cercle de portée autour de la parabole (rayon 100 m, non interactif)
    cerclePortee = L.circle([etat.lat, etat.lon], {
      radius: 100,
      color: '#0B5FFF',
      weight: 1.5,
      opacity: 0.5,
      fillColor: '#0B5FFF',
      fillOpacity: 0.05,
      dashArray: '5, 5',
      interactive: false
    }).addTo(map);

    // Petit cercle bleu de précision GPS (type Google Maps, ex: 15 m)
    cerclePrecisionGps = L.circle([etat.lat, etat.lon], {
      radius: etat.gpsPrecisionM,
      color: '#0B5FFF',
      weight: 2,
      opacity: 0.8,
      fillColor: '#0B5FFF',
      fillOpacity: 0.2,
      interactive: false
    }).addTo(map);

    // Ligne verte de visée (#00C853)
    ligneVerte = L.polyline([], {
      color: '#00C853',
      weight: 4.5,
      opacity: 0.95,
      interactive: false
    }).addTo(map);

    // Marqueur rouge (#FF3B30) — draggable: false par défaut (verrouillé)
    const iconeMarqueur = L.divIcon({
      className: 'pro-marker-pin',
      iconSize: [34, 42],
      iconAnchor: [17, 40],
      html: `
        <svg width="34" height="42" viewBox="0 0 34 42" xmlns="http://www.w3.org/2000/svg">
          <path d="M17 1C8.7 1 2 7.7 2 16c0 10.5 15 24 15 24s15-13.5 15-24C32 7.7 25.3 1 17 1z"
                fill="#FF3B30" stroke="#FFFFFF" stroke-width="2.5"/>
          <circle cx="17" cy="16" r="5" fill="#FFFFFF"/>
        </svg>
      `
    });

    marqueurRouge = L.marker([etat.lat, etat.lon], {
      icon: iconeMarqueur,
      draggable: false,
      title: 'Position de la parabole (verrouillée par défaut)'
    }).addTo(map);

    flecheLigne = L.marker([etat.lat, etat.lon], {
      interactive: false,
      icon: creerIconeFleche(0)
    }).addTo(map);

    etiquetteDistance = L.marker([etat.lat, etat.lon], {
      interactive: false,
      icon: L.divIcon({
        className: 'sightline-dist-badge',
        iconSize: [80, 22],
        iconAnchor: [40, 11],
        html: '<div class="dist-pill-map">100 m</div>'
      })
    }).addTo(map);

    groupeObstaclesCarte = L.layerGroup().addTo(map);

    // Déplacement du marqueur uniquement si le mode Déverrouillé est actif
    marqueurRouge.on('drag', function (e) {
      if (etat.positionVerrouillee) return;
      const p = e.target.getLatLng();
      definirPosition(p.lat, p.lng, false);
    });

    marqueurRouge.on('dragend', function (e) {
      if (etat.positionVerrouillee) {
        marqueurRouge.setLatLng([etat.lat, etat.lon]);
        return;
      }
      const p = e.target.getLatLng();
      definirPosition(p.lat, p.lng, false);
    });

    // Clic sur la carte : déplace le marqueur UNIQUEMENT si mode Déverrouillé
    map.on('click', function (e) {
      if (etat.positionVerrouillee) return;
      definirPosition(e.latlng.lat, e.latlng.lng, false);
    });

    map.on('zoomend', function () {
      mettreAJourLigneVisee();
    });
  }

  function changerCoucheCarte(nomCouche) {
    if (!couchesCarte[nomCouche] || etat.coucheActive === nomCouche) return;
    map.removeLayer(couchesCarte[etat.coucheActive]);
    couchesCarte[nomCouche].addTo(map);
    etat.coucheActive = nomCouche;

    dom.layerButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.layer === nomCouche);
    });
  }

  function mettreAJourLigneVisee(azimutVrai) {
    if (!map || !ligneVerte || !flecheLigne) return;

    const az =
      typeof azimutVrai === 'number'
        ? azimutVrai
        : calculerPointageSatellite(etat.lat, etat.lon, etat.satLon).azimutVrai;

    // Adapter la longueur de la ligne au zoom pour garder la flèche et la distance visibles
    const zoom = map.getZoom();
    const metresParPixel =
      (40075016.686 * Math.cos(degVersRad(etat.lat))) / Math.pow(2, zoom + 8);
    const distanceMetres = Math.round(Math.max(50, metresParPixel * 145));

    const depart = [etat.lat, etat.lon];
    const arrivee = calculerPointDestination(etat.lat, etat.lon, az, distanceMetres);
    const milieu = calculerPointDestination(etat.lat, etat.lon, az, distanceMetres * 0.55);

    ligneVerte.setLatLngs([depart, arrivee]);
    flecheLigne.setLatLng(arrivee);
    flecheLigne.setIcon(creerIconeFleche(az));

    const texteDistance =
      distanceMetres >= 1000
        ? `${(distanceMetres / 1000).toFixed(1)} km`
        : `${distanceMetres} m`;

    etiquetteDistance.setLatLng(milieu);
    etiquetteDistance.setIcon(
      L.divIcon({
        className: 'sightline-dist-badge',
        iconSize: [74, 22],
        iconAnchor: [37, 11],
        html: `<div class="dist-pill-map">${texteDistance}</div>`
      })
    );
  }

  // --------------------------------------------------------------------------
  // 5. Mise à jour des résultats et micro-animations
  // --------------------------------------------------------------------------
  function animerChiffres() {
    const maintenant = Date.now();
    if (maintenant - etat.derniereMajPulse < 220) return;
    etat.derniereMajPulse = maintenant;

    [dom.resAzimutVrai, dom.resAzimutMag, dom.resElevation, dom.resSkew].forEach(
      (el) => {
        el.classList.add('pulse');
        setTimeout(() => el.classList.remove('pulse'), 180);
      }
    );
  }

  function definirPosition(lat, lon, recentrer) {
    etat.lat = lat;
    etat.lon = lon;

    if (marqueurRouge) marqueurRouge.setLatLng([lat, lon]);
    if (cerclePortee) cerclePortee.setLatLng([lat, lon]);
    if (cerclePrecisionGps) cerclePrecisionGps.setLatLng([lat, lon]);
    if (recentrer && map) map.panTo([lat, lon]);

    mettreAJourResultats();
  }

  function mettreAJourResultats() {
    const res = calculerPointageSatellite(etat.lat, etat.lon, etat.satLon);

    // Champs Lat / Lon synchronisés (sauf si l'utilisateur est en train d'écrire dedans)
    if (document.activeElement !== dom.inputLat) {
      dom.inputLat.value = etat.lat.toFixed(4);
    }
    if (document.activeElement !== dom.inputLon) {
      dom.inputLon.value = etat.lon.toFixed(4);
    }
    dom.coordsReadable.textContent = `${Math.abs(etat.lat).toFixed(4)}° ${etat.lat >= 0 ? 'N' : 'S'}, ${Math.abs(etat.lon).toFixed(4)}° ${etat.lon >= 0 ? 'E' : 'W'}`;

    // Badge satellite actif
    dom.activeSatBadge.textContent = formaterSatLon(etat.satLon);

    // Phrase claire façon Dishpointer
    dom.resPhrase.textContent = `${res.direction} à ${res.azimutVrai.toFixed(1)}°`;

    // Valeurs principales
    dom.resAzimutVrai.textContent = `${res.azimutVrai.toFixed(1)}°`;
    dom.resAzimutMag.textContent = `${res.azimutMagnetique.toFixed(1)}°`;
    dom.resDirection.textContent = res.direction;
    dom.resElevation.textContent = `${res.elevation.toFixed(1)}°`;

    const skewSigne = res.skewLnb > 0 ? `+${res.skewLnb.toFixed(1)}` : res.skewLnb.toFixed(1);
    dom.resSkew.textContent = `${skewSigne}°`;

    if (Math.abs(res.skewLnb) < 0.2) {
      dom.resSkewSens.textContent = 'Droite (0°)';
      dom.lnbDesc.textContent = 'Gardez la tête LNB bien verticale (0°).';
    } else if (res.skewLnb < 0) {
      dom.resSkewSens.textContent = 'Anti-horaire';
      dom.lnbDesc.textContent = `Tournez la tête de ${Math.abs(res.skewLnb).toFixed(1)}° vers la gauche (sens anti-horaire vue de derrière).`;
    } else {
      dom.resSkewSens.textContent = 'Horaire';
      dom.lnbDesc.textContent = `Tournez la tête de ${Math.abs(res.skewLnb).toFixed(1)}° vers la droite (sens horaire vue de derrière).`;
    }

    // Rotation animée du schéma SVG LNB
    if (dom.lnbRotor) {
      dom.lnbRotor.setAttribute('transform', `rotate(${res.skewLnb.toFixed(1)} 55 55)`);
    }

    dom.resDistance.textContent = `${Math.round(res.distanceKm).toLocaleString('fr-FR')} km`;
    const sensDecl = res.declinaison < 0 ? 'Ouest' : 'Est';
    dom.resDeclinaison.textContent = `${res.declinaison.toFixed(2)}° (${sensDecl})`;

    // Alerte si satellite sous l'horizon
    dom.horizonAlert.classList.toggle('hidden', res.elevation > 0);

    animerChiffres();
    mettreAJourLigneVisee(res.azimutVrai);
    mettreAJourBoussole(res);
    mettreAJourObstacles(res);
    mettreAJourRecommandationsSatellites();
    mettreAJourDiametreEtQualite(res);
    if (etat.installateurGpsActif) {
      mettreAJourGuidageInstallateur();
    }
  }

  /**
   * Calcule le diamètre d'antenne conseillé et la qualité estimée du signal
   * en fonction du lieu au Togo, de l'élévation et du satellite sélectionné.
   */
  function mettreAJourDiametreEtQualite(res) {
    if (!dom.resDishSize || !dom.resSignalQuality || !dom.signalQualityTile) return;

    const zone = detecterZoneTogo(etat.lat, etat.lon);
    const satActif = SATELLITES_TOGO.find((s) => Math.abs(s.lon - etat.satLon) < 0.01);
    const satId = satActif ? satActif.id : 'manuel';

    // Diamètre recommandé selon le satellite et la zone pluviométrique
    let diametre = '90 cm';
    let noteDiam = zone.label;

    if (satId === 'eutelsat-36') {
      diametre = zone.pluieForte ? '80 cm' : '60–80 cm';
      noteDiam = zone.pluieForte ? 'Marge pluie (Sud)' : 'Réception facile';
    } else if (satId === 'ses-5' || satId === 'eutelsat-7c') {
      diametre = zone.pluieForte ? '90 cm' : '80 cm';
      noteDiam = 'Bande Ku Afrique';
    } else if (satId === 'astra-2f' || satId === 'eutelsat-16a') {
      diametre = '90–100 cm';
      noteDiam = zone.pluieForte ? 'Marge pluie (Sud)' : 'Bon compromis';
    } else if (satId === 'nilesat-7w') {
      diametre = zone.id === 'savanes' || zone.id === 'kara' ? '90 cm' : '110–120 cm';
      noteDiam = zone.id === 'savanes' || zone.id === 'kara' ? 'Fort au Nord-Togo' : 'Faisceau Nord';
    } else if (satId === 'intelsat-35e' || satId === 'arabsat-5a') {
      diametre = '120 cm+';
      noteDiam = 'Grande parabole';
    } else if (res.elevation < 20) {
      diametre = '110 cm+';
      noteDiam = 'Visée basse';
    }

    dom.resDishSize.textContent = diametre;
    dom.resDishNote.textContent = noteDiam;

    // Qualité estimée selon l'élévation réelle (dégagement & trajet atmosphérique)
    dom.signalQualityTile.classList.remove('kpi-green', 'kpi-blue', 'kpi-amber', 'kpi-red');

    if (res.elevation <= 0) {
      dom.signalQualityTile.classList.add('kpi-red');
      dom.resSignalQuality.textContent = 'Impossible';
      dom.resSignalNote.textContent = 'Sous l’horizon';
    } else if (res.elevation >= 50) {
      dom.signalQualityTile.classList.add('kpi-green');
      dom.resSignalQuality.textContent = 'Excellente';
      dom.resSignalNote.textContent = `Angle haut (${res.elevation.toFixed(0)}°)`;
    } else if (res.elevation >= 32) {
      dom.signalQualityTile.classList.add('kpi-blue');
      dom.resSignalQuality.textContent = 'Très bonne';
      dom.resSignalNote.textContent = `Trajet stable (${res.elevation.toFixed(0)}°)`;
    } else if (res.elevation >= 15) {
      dom.signalQualityTile.classList.add('kpi-amber');
      dom.resSignalQuality.textContent = 'Moyenne';
      dom.resSignalNote.textContent = 'Surveiller obstacles';
    } else {
      dom.signalQualityTile.classList.add('kpi-red');
      dom.resSignalQuality.textContent = 'Faible';
      dom.resSignalNote.textContent = 'Angle très rasant';
    }
  }

  /**
   * Identifie la région approximative au Togo selon les coordonnées (lat, lon)
   * afin d'adapter la recommandation de satellites et de diamètre d'antenne.
   */
  function detecterZoneTogo(lat, lon) {
    const dansTogo = lat >= 5.9 && lat <= 11.2 && lon >= -0.2 && lon <= 1.95;
    if (!dansTogo) {
      return { id: 'hors-togo', label: 'Hors Togo', pluieForte: false };
    }
    if (lat < 6.7) {
      return { id: 'maritime', label: 'Sud-Togo (Maritime)', pluieForte: true };
    }
    if (lat < 8.3) {
      return { id: 'plateaux', label: 'Plateaux', pluieForte: true };
    }
    if (lat < 9.25) {
      return { id: 'centrale', label: 'Région Centrale', pluieForte: false };
    }
    if (lat < 10.15) {
      return { id: 'kara', label: 'Région de la Kara', pluieForte: false };
    }
    return { id: 'savanes', label: 'Nord-Togo (Savanes)', pluieForte: false };
  }

  /**
   * Calcule et affiche les 3 meilleurs satellites recommandés pour le lieu actif
   * selon l'élévation réelle (dégagement obstacles) et la zone géographique.
   */
  function mettreAJourRecommandationsSatellites() {
    if (!dom.satRecoList || !dom.satZoneBadge) return;

    const zone = detecterZoneTogo(etat.lat, etat.lon);
    dom.satZoneBadge.textContent = zone.label;

    // Priorités régionales Togo (Canal+ 36E toujours fort; Nilesat 7W / Arabsat meilleurs au Nord; SES5 & Astra2F très bons partout)
    const bonusParZone = {
      'eutelsat-36': 45,
      'ses-5': 30,
      'astra-2f': 24,
      'eutelsat-16a': 22,
      'nilesat-7w': zone.id === 'savanes' || zone.id === 'kara' ? 28 : 14,
      'eutelsat-7c': 18,
      'amos-17': 16,
      'arabsat-5a': zone.id === 'savanes' || zone.id === 'kara' ? 20 : 12,
      'eutelsat-9b': 10,
      'intelsat-35e': 5
    };

    const evalues = SATELLITES_TOGO.map((sat) => {
      const calc = calculerPointageSatellite(etat.lat, etat.lon, sat.lon);
      if (calc.elevation <= 5) {
        return null;
      }

      // Score = élévation (angle haut = moins d'obstacles) + pertinence au Togo
      const score = calc.elevation * 0.65 + (bonusParZone[sat.id] || 10);

      let raison = '';
      if (sat.id === 'eutelsat-36') {
        raison = zone.pluieForte
          ? 'N°1 Canal+ Afrique • Prendre 80 cm anti-pluie'
          : 'N°1 Canal+ Afrique • Signal très stable (60–80 cm)';
      } else if (sat.id === 'ses-5') {
        raison = `Visée très haute (${calc.elevation.toFixed(0)}°) • Idéal toits en ville`;
      } else if (sat.id === 'nilesat-7w') {
        raison =
          zone.id === 'savanes' || zone.id === 'kara'
            ? 'Très capté au Nord-Togo • Chaînes arabes/FTA'
            : 'Chaînes arabes & FTA • Prévoir 90–120 cm';
      } else if (sat.id === 'astra-2f') {
        raison = 'Bouquets anglophones • Bonne élévation';
      } else if (sat.id === 'eutelsat-16a') {
        raison = `Angle élevé (${calc.elevation.toFixed(0)}°) • Chaînes Afrique francophone`;
      } else {
        raison = `Azimut ${calc.azimutVrai.toFixed(0)}° • Signal dégagé`;
      }

      return { sat, calc, score, raison };
    })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);

    dom.satRecoList.innerHTML = '';

    evalues.forEach(({ sat, calc, raison }) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const estActif = Math.abs(etat.satLon - sat.lon) < 0.01;
      btn.className = `sat-reco-btn ${estActif ? 'active' : ''}`;

      const blocGauche = document.createElement('div');
      blocGauche.className = 'sat-reco-main';

      const nomEl = document.createElement('span');
      nomEl.className = 'sat-reco-name';
      nomEl.textContent = sat.nom;

      const raisonEl = document.createElement('span');
      raisonEl.className = 'sat-reco-reason';
      raisonEl.textContent = raison;

      blocGauche.appendChild(nomEl);
      blocGauche.appendChild(raisonEl);

      const elevEl = document.createElement('span');
      elevEl.className = 'sat-reco-elev';
      elevEl.textContent = `Élév. ${calc.elevation.toFixed(1)}°`;

      btn.appendChild(blocGauche);
      btn.appendChild(elevEl);

      btn.addEventListener('click', function () {
        dom.satSearchInput.value = '';
        remplirListeSatellites('');
        satelliteSelectionneId = sat.id;
        dom.satSelect.value = sat.id;
        dom.manualSatBox.classList.add('hidden');
        etat.satLon = sat.lon;
        dom.satUsageNote.textContent = sat.usage;
        mettreAJourResultats();
      });

      dom.satRecoList.appendChild(btn);
    });
  }

  // --------------------------------------------------------------------------
  // 6. Satellites (recherche + sélection + longitude manuelle) & UI
  // --------------------------------------------------------------------------
  let satelliteSelectionneId = 'eutelsat-36';

  function analyserLongitudeManuelle(texte) {
    if (!texte) return null;
    const nettoye = texte.trim().toUpperCase().replace(',', '.');
    const match = nettoye.match(/^([+-]?\d+(?:\.\d+)?)\s*([EW])?$/);
    if (!match) return null;
    let val = parseFloat(match[1]);
    if (Number.isNaN(val)) return null;
    if (match[2] === 'W') val = -Math.abs(val);
    if (match[2] === 'E') val = Math.abs(val);
    if (val < -180 || val > 180) return null;
    return val;
  }

  function remplirListeSatellites(filtre) {
    const terme = (filtre || '').trim().toLowerCase();
    dom.satSelect.innerHTML = '';

    const filtres = SATELLITES_TOGO.filter((sat) => {
      if (!terme) return true;
      return (
        sat.nom.toLowerCase().includes(terme) ||
        sat.usage.toLowerCase().includes(terme) ||
        formaterSatLon(sat.lon).toLowerCase().includes(terme)
      );
    });

    filtres.forEach((sat) => {
      const opt = document.createElement('option');
      opt.value = sat.id;
      opt.textContent = sat.nom;
      dom.satSelect.appendChild(opt);
    });

    const optManuel = document.createElement('option');
    optManuel.value = 'manuel';
    optManuel.textContent = '⚙️ Longitude manuelle personnalisée...';
    dom.satSelect.appendChild(optManuel);

    // Conserver ou sélectionner le premier résultat correspondant
    const existe = filtres.some((s) => s.id === satelliteSelectionneId);
    if (existe) {
      dom.satSelect.value = satelliteSelectionneId;
    } else if (filtres.length > 0) {
      satelliteSelectionneId = filtres[0].id;
      dom.satSelect.value = filtres[0].id;
      etat.satLon = filtres[0].lon;
      dom.satUsageNote.textContent = filtres[0].usage;
      mettreAJourResultats();
    } else if (satelliteSelectionneId === 'manuel') {
      dom.satSelect.value = 'manuel';
    }
  }

  function initialiserSatellites() {
    remplirListeSatellites('');

    dom.satSearchInput.addEventListener('input', function () {
      remplirListeSatellites(this.value);
    });

    dom.satSelect.addEventListener('change', function () {
      satelliteSelectionneId = this.value;
      if (this.value === 'manuel') {
        dom.manualSatBox.classList.remove('hidden');
        dom.satUsageNote.textContent =
          'Entrez une longitude personnalisée (ex: 36E, 7W ou -7.0).';
        dom.manualSatInput.focus();
        return;
      }

      dom.manualSatBox.classList.add('hidden');
      const sat = SATELLITES_TOGO.find((s) => s.id === this.value);
      if (!sat) return;
      etat.satLon = sat.lon;
      dom.satUsageNote.textContent = sat.usage;
      mettreAJourResultats();
    });

    function appliquerSatManuel() {
      const val = analyserLongitudeManuelle(dom.manualSatInput.value);
      if (val === null) {
        alert('Longitude invalide. Exemple : 36E, 7W ou -7.0.');
        return;
      }
      etat.satLon = val;
      dom.satUsageNote.textContent = `Satellite personnalisé à ${formaterSatLon(val)}`;
      mettreAJourResultats();
    }

    dom.applyManualSatBtn.addEventListener('click', appliquerSatManuel);
    dom.manualSatInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        appliquerSatManuel();
      }
    });
  }

  function appliquerCoordonneesManuelles() {
    const lat = parseFloat(dom.inputLat.value);
    const lon = parseFloat(dom.inputLon.value);

    if (
      Number.isNaN(lat) ||
      Number.isNaN(lon) ||
      lat < -85 ||
      lat > 85 ||
      lon < -180 ||
      lon > 180
    ) {
      alert('Coordonnées invalides. Exemple pour Lomé : Lat 6.1375, Lon 1.2224.');
      return;
    }

    definirPosition(lat, lon, true);
    if (map) {
      map.setView([lat, lon], Math.max(map.getZoom(), 15));
    }
  }

  function mettreAJourEtatVerrou() {
    const verrouille = etat.positionVerrouillee;
    if (marqueurRouge && marqueurRouge.dragging) {
      if (verrouille) {
        marqueurRouge.dragging.disable();
      } else {
        marqueurRouge.dragging.enable();
      }
    }

    if (dom.lockPosBtn) {
      dom.lockPosBtn.classList.toggle('locked', verrouille);
      dom.lockPosBtn.classList.toggle('unlocked', !verrouille);
      dom.lockPosBtn.setAttribute('aria-pressed', String(verrouille));
      dom.lockPosBtn.textContent = verrouille ? '🔒 Verrouillée' : '🔓 Déverrouillée';
    }

    if (dom.mapTipPill) {
      dom.mapTipPill.innerHTML = verrouille
        ? '🔒 Position verrouillée • Touchez « Verrouillée » pour déplacer'
        : '🔓 Déverrouillée • Glissez le <span class="dot-red"></span> <strong>marqueur rouge</strong> ou touchez la carte';
    }
  }

  function initialiserInterface() {
    // Boutons Carte / Satellite / Hybride
    dom.layerButtons.forEach((btn) => {
      btn.addEventListener('click', function () {
        changerCoucheCarte(this.dataset.layer);
      });
    });

    // Verrouiller / Déverrouiller la position du marqueur
    if (dom.lockPosBtn) {
      dom.lockPosBtn.addEventListener('click', function () {
        etat.positionVerrouillee = !etat.positionVerrouillee;
        mettreAJourEtatVerrou();
      });
    }
    mettreAJourEtatVerrou();

    // Coordonnées manuelles Lat / Lon
    dom.applyCoordsBtn.addEventListener('click', appliquerCoordonneesManuelles);
    [dom.inputLat, dom.inputLon].forEach((input) => {
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          appliquerCoordonneesManuelles();
        }
      });
    });

    // Recentrer sur le marqueur
    dom.centerMarkerBtn.addEventListener('click', function () {
      if (map) {
        map.setView([etat.lat, etat.lon], Math.max(map.getZoom(), 15));
      }
    });

    // Ouvrir Google Street View à la position du marqueur
    dom.streetviewBtn.addEventListener('click', function () {
      const url = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${etat.lat.toFixed(6)},${etat.lon.toFixed(6)}`;
      window.open(url, '_blank', 'noopener');
    });

    // Bottom sheet glissable sur mobile
    dom.sheetToggleBtn.addEventListener('click', function () {
      const etendu = dom.resultsSheet.classList.toggle('expanded');
      this.setAttribute('aria-expanded', String(etendu));
    });

    // Modale Aide
    dom.helpBtn.addEventListener('click', function () {
      dom.helpModal.classList.remove('hidden');
    });

    dom.closeHelpBtn.addEventListener('click', function () {
      dom.helpModal.classList.add('hidden');
    });

    dom.helpModal.addEventListener('click', function (e) {
      if (e.target === dom.helpModal) {
        dom.helpModal.classList.add('hidden');
      }
    });
  }

  // --------------------------------------------------------------------------
  // 7. Adresse Nominatim temps réel, GPS "Ma position" & Historique navigateur
  // --------------------------------------------------------------------------
  const CLE_HISTORIQUE = 'dishpointer_tg_v2_history';
  const MAX_HISTORIQUE = 5;
  let timerAdresse = null;
  let controleurNominatim = null;

  function afficherStatutAdresse(msg, estErreur) {
    if (!msg) {
      dom.addressStatus.textContent = '';
      dom.addressStatus.classList.add('hidden');
      dom.addressStatus.classList.remove('error');
      return;
    }
    dom.addressStatus.textContent = msg;
    dom.addressStatus.classList.remove('hidden');
    dom.addressStatus.classList.toggle('error', Boolean(estErreur));
  }

  function lireHistorique() {
    try {
      const brut = localStorage.getItem(CLE_HISTORIQUE);
      const liste = brut ? JSON.parse(brut) : [];
      return Array.isArray(liste) ? liste : [];
    } catch (_e) {
      return [];
    }
  }

  function ecrireHistorique(liste) {
    try {
      localStorage.setItem(CLE_HISTORIQUE, JSON.stringify(liste));
    } catch (_e) {
      // Ignorer si le stockage local est indisponible
    }
  }

  function ajouterHistorique(nom, lat, lon) {
    const liste = lireHistorique().filter(
      (item) =>
        Math.abs(item.lat - lat) > 0.0002 || Math.abs(item.lon - lon) > 0.0002
    );
    liste.unshift({
      nom: nom.trim() || `${lat.toFixed(4)}, ${lon.toFixed(4)}`,
      lat: Number(lat.toFixed(6)),
      lon: Number(lon.toFixed(6))
    });
    ecrireHistorique(liste.slice(0, MAX_HISTORIQUE));
    afficherHistorique();
  }

  function afficherHistorique() {
    const liste = lireHistorique();
    dom.historyList.innerHTML = '';

    if (liste.length === 0) {
      dom.historyBox.classList.add('hidden');
      return;
    }

    dom.historyBox.classList.remove('hidden');
    liste.forEach((item) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'history-chip-btn';
      btn.textContent = item.nom;
      btn.title = `${item.nom} (${item.lat.toFixed(4)}, ${item.lon.toFixed(4)})`;
      btn.addEventListener('click', function () {
        definirPosition(item.lat, item.lon, false);
        if (map) {
          map.setView([item.lat, item.lon], Math.max(map.getZoom(), 16));
        }
        afficherStatutAdresse(`Position chargée : ${item.nom}`, false);
      });
      li.appendChild(btn);
      dom.historyList.appendChild(li);
    });
  }

  function extraireNomLieu(item) {
    const addr = item.address || {};
    const lieu =
      addr.suburb ||
      addr.neighbourhood ||
      addr.quarter ||
      addr.city_district ||
      addr.town ||
      addr.city ||
      addr.village ||
      item.name ||
      item.display_name.split(',')[0];
    const ville = addr.city || addr.town || addr.state || 'Togo';
    if (lieu && ville && lieu !== ville) {
      return `${lieu}, ${ville}`;
    }
    return lieu || 'Togo';
  }

  function afficherSuggestionsAdresse(resultats) {
    dom.addressSuggestions.innerHTML = '';
    if (!resultats || resultats.length === 0) {
      dom.addressSuggestions.classList.add('hidden');
      afficherStatutAdresse(
        'Aucun lieu trouvé au Togo. Essayez Agoè, Bè, Kara, Sokodé...',
        true
      );
      return;
    }

    resultats.forEach((item) => {
      const lat = parseFloat(item.lat);
      const lon = parseFloat(item.lon);
      if (Number.isNaN(lat) || Number.isNaN(lon)) return;

      const titreCourt = extraireNomLieu(item);
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'suggestion-btn';

      const t = document.createElement('span');
      t.className = 'suggestion-title';
      t.textContent = titreCourt;

      const sub = document.createElement('span');
      sub.className = 'suggestion-sub';
      sub.textContent = item.display_name;

      btn.appendChild(t);
      btn.appendChild(sub);

      btn.addEventListener('click', function () {
        dom.addressInput.value = titreCourt;
        dom.addressSuggestions.classList.add('hidden');
        definirPosition(lat, lon, false);
        if (map) {
          map.setView([lat, lon], 16);
        }
        ajouterHistorique(titreCourt, lat, lon);
        afficherStatutAdresse(`Centré sur : ${titreCourt}`, false);
      });

      li.appendChild(btn);
      dom.addressSuggestions.appendChild(li);
    });

    dom.addressSuggestions.classList.remove('hidden');
  }

  async function chercherAdresseNominatim(requete) {
    const q = requete.trim();
    if (q.length < 2) {
      dom.addressSuggestions.classList.add('hidden');
      afficherStatutAdresse('', false);
      return;
    }

    if (controleurNominatim) {
      controleurNominatim.abort();
    }
    controleurNominatim = new AbortController();
    afficherStatutAdresse('Recherche au Togo...', false);

    try {
      const url = new URL('https://nominatim.openstreetmap.org/search');
      url.searchParams.set('format', 'jsonv2');
      url.searchParams.set('countrycodes', 'tg');
      url.searchParams.set('limit', '6');
      url.searchParams.set('addressdetails', '1');
      url.searchParams.set('accept-language', 'fr');
      url.searchParams.set('q', q);

      const res = await fetch(url.toString(), {
        signal: controleurNominatim.signal,
        headers: { Accept: 'application/json' }
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      afficherStatutAdresse('', false);
      afficherSuggestionsAdresse(data);
    } catch (err) {
      if (err.name === 'AbortError') return;
      dom.addressSuggestions.classList.add('hidden');
      afficherStatutAdresse(
        'Connexion instable : impossible de joindre Nominatim.',
        true
      );
    }
  }

  function activerMaPositionGPS() {
    if (!('geolocation' in navigator)) {
      afficherStatutAdresse(
        'GPS non supporté sur ce navigateur.',
        true
      );
      return;
    }

    dom.gpsBtn.disabled = true;
    dom.gpsBtn.textContent = '📡 GPS...';
    afficherStatutAdresse('Localisation GPS en cours...', false);

    navigator.geolocation.getCurrentPosition(
      function (pos) {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        const precision = Math.max(5, Math.round(pos.coords.accuracy || 15));

        etat.gpsPrecisionM = precision;
        if (cerclePrecisionGps) {
          cerclePrecisionGps.setRadius(precision);
        }

        definirPosition(lat, lon, false);
        if (map) {
          map.setView([lat, lon], 17);
        }

        ajouterHistorique(`GPS (${lat.toFixed(4)}, ${lon.toFixed(4)})`, lat, lon);
        afficherStatutAdresse(`Position GPS trouvée (précision ±${precision} m).`, false);

        dom.gpsBtn.disabled = false;
        dom.gpsBtn.textContent = '📍 Ma position';
      },
      function (err) {
        let msg = 'Impossible de récupérer le GPS.';
        if (err.code === 1) msg = 'Autorisation GPS refusée.';
        else if (err.code === 2) msg = 'Signal GPS introuvable à l’intérieur.';
        else if (err.code === 3) msg = 'Délai GPS dépassé. Réessayez dehors.';
        afficherStatutAdresse(msg, true);
        dom.gpsBtn.disabled = false;
        dom.gpsBtn.textContent = '📍 Ma position';
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  }

  function initialiserAdresseEtGPS() {
    dom.addressInput.addEventListener('input', function () {
      clearTimeout(timerAdresse);
      const val = this.value;
      if (val.trim().length < 2) {
        dom.addressSuggestions.classList.add('hidden');
        afficherStatutAdresse('', false);
        return;
      }
      timerAdresse = setTimeout(() => chercherAdresseNominatim(val), 420);
    });

    dom.addressForm.addEventListener('submit', function (e) {
      e.preventDefault();
      clearTimeout(timerAdresse);
      chercherAdresseNominatim(dom.addressInput.value);
    });

    document.addEventListener('click', function (e) {
      if (!dom.addressForm.contains(e.target)) {
        dom.addressSuggestions.classList.add('hidden');
      }
    });

    dom.gpsBtn.addEventListener('click', activerMaPositionGPS);

    dom.clearHistoryBtn.addEventListener('click', function () {
      ecrireHistorique([]);
      afficherHistorique();
    });

    afficherHistorique();
  }

  // --------------------------------------------------------------------------
  // 8. Outils Pro : Boussole animée, Obstacles, Copier, WhatsApp, Paramètres URL
  // --------------------------------------------------------------------------
  function afficherToastPro(msg, estErreur) {
    if (!msg) {
      dom.proToast.textContent = '';
      dom.proToast.classList.add('hidden');
      dom.proToast.classList.remove('error');
      return;
    }
    dom.proToast.textContent = msg;
    dom.proToast.classList.remove('hidden');
    dom.proToast.classList.toggle('error', Boolean(estErreur));
  }

  // --- 8.1 Boussole temps réel avec aiguille animée ---
  function mettreAJourBoussole(res) {
    const c = res || calculerPointageSatellite(etat.lat, etat.lon, etat.satLon);
    const cap = etat.capteurActif && etat.capTelephone !== null ? etat.capTelephone : 0;

    if (dom.compassRose) {
      dom.compassRose.setAttribute('transform', `rotate(${-cap} 70 70)`);
    }
    if (dom.compassNeedle) {
      dom.compassNeedle.setAttribute('transform', `rotate(${c.azimutVrai - cap} 70 70)`);
    }
    if (dom.compassCapValue) {
      dom.compassCapValue.textContent = `${c.azimutVrai.toFixed(1)}° (${c.direction})`;
    }
  }

  function surOrientationTelephone(e) {
    let cap = null;
    if (typeof e.webkitCompassHeading === 'number') {
      cap = e.webkitCompassHeading;
    } else if (e.alpha !== null) {
      cap = (360 - e.alpha) % 360;
    }
    if (cap !== null && !Number.isNaN(cap)) {
      etat.capTelephone = cap;
      mettreAJourBoussole();
    }
  }

  async function basculerBoussoleTelephone() {
    if (etat.capteurActif) {
      etat.capteurActif = false;
      etat.capTelephone = null;
      window.removeEventListener('deviceorientationabsolute', surOrientationTelephone);
      window.removeEventListener('deviceorientation', surOrientationTelephone);
      dom.compassSensorBtn.classList.remove('active');
      dom.compassSensorBtn.textContent = '🧭 Boussole téléphone';
      mettreAJourBoussole();
      return;
    }

    if (
      typeof DeviceOrientationEvent !== 'undefined' &&
      typeof DeviceOrientationEvent.requestPermission === 'function'
    ) {
      try {
        const perm = await DeviceOrientationEvent.requestPermission();
        if (perm !== 'granted') {
          afficherToastPro('Permission boussole refusée.', true);
          return;
        }
      } catch (_err) {
        afficherToastPro('Capteur boussole inaccessible.', true);
        return;
      }
    }

    if (!('DeviceOrientationEvent' in window)) {
      afficherToastPro('Capteur magnétique absent sur cet appareil.', true);
      return;
    }

    etat.capteurActif = true;
    window.addEventListener('deviceorientationabsolute', surOrientationTelephone);
    window.addEventListener('deviceorientation', surOrientationTelephone);
    dom.compassSensorBtn.classList.add('active');
    dom.compassSensorBtn.textContent = '🧭 Capteur actif';
    afficherToastPro('', false);
  }

  // --- 8.2 Vérifier les obstacles (Ligne d'élévation + hauteurs + OSM Overpass) ---
  let obstaclesOsm = [];

  function hauteurMaxObstacle(distM, elevDeg, hAntenne) {
    if (elevDeg <= 0) return 0;
    return hAntenne + distM * Math.tan(degVersRad(elevDeg));
  }

  function distanceEtCap(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const phi1 = degVersRad(lat1);
    const phi2 = degVersRad(lat2);
    const dPhi = degVersRad(lat2 - lat1);
    const dLam = degVersRad(lon2 - lon1);

    const a =
      Math.sin(dPhi / 2) * Math.sin(dPhi / 2) +
      Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLam / 2) * Math.sin(dLam / 2);
    const dist = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    const y = Math.sin(dLam) * Math.cos(phi2);
    const x =
      Math.cos(phi1) * Math.sin(phi2) -
      Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLam);
    const cap = (radVersDeg(Math.atan2(y, x)) + 360) % 360;
    return { dist, cap };
  }

  function mettreAJourObstacles(res) {
    const c = res || calculerPointageSatellite(etat.lat, etat.lon, etat.satLon);
    const hAnt = etat.hauteurAntenneM;
    const dObst = etat.distanceObstacleM;

    if (dom.antennaHVal) dom.antennaHVal.textContent = `${hAnt} m`;
    if (dom.obstacleDVal) dom.obstacleDVal.textContent = `${dObst} m`;

    const hMax = hauteurMaxObstacle(dObst, c.elevation, hAnt);

    if (dom.obstacleSummary) {
      dom.obstacleSummary.innerHTML =
        c.elevation <= 0
          ? 'Satellite sous l’horizon (élévation ≤ 0°).'
          : `À <strong>${dObst} m</strong>, hauteur maximale autorisée : <strong>${hMax.toFixed(1)} m</strong>.`;
    }

    // Mettre à jour le schéma SVG de la ligne d'élévation
    if (dom.elevRayLine && dom.elevObstLine) {
      const yAnt = 92 - Math.min(20, hAnt) * 0.8;
      const xEnd = 258;
      const dx = xEnd - 28;
      const dy = c.elevation > 0 ? Math.min(72, Math.tan(degVersRad(c.elevation)) * 75) : 0;
      const yEnd = Math.max(10, yAnt - dy);

      dom.elevRayLine.setAttribute('y1', yAnt.toFixed(1));
      dom.elevRayLine.setAttribute('y2', yEnd.toFixed(1));

      const ratioD = (dObst - 5) / 195;
      const xObst = 48 + ratioD * 190;
      const tRay = (xObst - 28) / dx;
      const yObstTop = yAnt - tRay * (yAnt - yEnd);

      dom.elevObstLine.setAttribute('x1', xObst.toFixed(1));
      dom.elevObstLine.setAttribute('x2', xObst.toFixed(1));
      dom.elevObstLine.setAttribute('y2', Math.max(10, yObstTop).toFixed(1));

      dom.elevObstLabel.setAttribute('x', xObst.toFixed(1));
      dom.elevObstLabel.textContent = `${dObst} m`;

      dom.elevMaxLabel.setAttribute('x', Math.min(210, xObst + 8).toFixed(1));
      dom.elevMaxLabel.setAttribute('y', Math.max(16, yObstTop - 2).toFixed(1));
      dom.elevMaxLabel.textContent = `Max ${hMax.toFixed(0)} m`;
    }

    // Marqueurs d'altitude sur la carte le long de la ligne verte
    if (groupeObstaclesCarte) {
      groupeObstaclesCarte.clearLayers();
      if (etat.obstaclesActifs && c.elevation > 0) {
        [15, 30, 50, 100, 150].forEach((d) => {
          const pt = calculerPointDestination(etat.lat, etat.lon, c.azimutVrai, d);
          const hm = hauteurMaxObstacle(d, c.elevation, hAnt);
          const badge = L.divIcon({
            className: 'sightline-dist-badge',
            iconSize: [90, 20],
            iconAnchor: [45, 10],
            html: `<div class="obstacle-map-pill">${d}m : max ${hm.toFixed(0)}m</div>`
          });
          L.marker(pt, { icon: badge, interactive: false }).addTo(groupeObstaclesCarte);
        });

        obstaclesOsm.forEach((o) => {
          L.circleMarker([o.lat, o.lon], {
            radius: 6,
            color: '#FFFFFF',
            weight: 1.5,
            fillColor: o.bloque ? '#FF3B30' : '#F59E0B',
            fillOpacity: 0.9
          })
            .bindPopup(`<strong>${o.label}</strong><br>${Math.round(o.dist)} m — ${o.info}`)
            .addTo(groupeObstaclesCarte);
        });
      }
    }
  }

  async function scannerBatimentsOSM() {
    const c = calculerPointageSatellite(etat.lat, etat.lon, etat.satLon);
    dom.osmStatusText.textContent = 'Analyse des bâtiments / arbres OpenStreetMap...';
    dom.osmList.innerHTML = '';

    const q = `
      [out:json][timeout:10];
      (
        way["building"](around:160,${etat.lat},${etat.lon});
        node["natural"="tree"](around:160,${etat.lat},${etat.lon});
        way["natural"="wood"](around:160,${etat.lat},${etat.lon});
      );
      out center tags;
    `;

    try {
      const rep = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: 'data=' + encodeURIComponent(q)
      });
      if (!rep.ok) throw new Error(`HTTP ${rep.status}`);
      const json = await rep.json();
      const elems = Array.isArray(json.elements) ? json.elements : [];

      const trouves = [];
      elems.forEach((el) => {
        const lat = el.lat !== undefined ? el.lat : el.center && el.center.lat;
        const lon = el.lon !== undefined ? el.lon : el.center && el.center.lon;
        if (typeof lat !== 'number' || typeof lon !== 'number') return;

        const { dist, cap } = distanceEtCap(etat.lat, etat.lon, lat, lon);
        if (dist < 3 || dist > 160) return;
        const diff = Math.abs(((cap - c.azimutVrai + 540) % 360) - 180);
        if (diff > 22) return;

        const tags = el.tags || {};
        const label = tags.name || (tags.natural ? 'Arbre / Bois' : 'Bâtiment');
        let h = null;
        if (tags.height) h = parseFloat(String(tags.height).replace(',', '.'));
        else if (tags['building:levels']) h = parseFloat(tags['building:levels']) * 3.2;
        if (Number.isNaN(h)) h = null;

        const hm = hauteurMaxObstacle(dist, c.elevation, etat.hauteurAntenneM);
        const bloque = h !== null && h > hm;
        const info = h !== null ? `~${h.toFixed(1)} m (max ${hm.toFixed(1)} m)` : `Max ${hm.toFixed(1)} m`;
        trouves.push({ lat, lon, dist, label, bloque, info });
      });

      trouves.sort((a, b) => a.dist - b.dist);
      obstaclesOsm = trouves.slice(0, 10);

      if (obstaclesOsm.length === 0) {
        dom.osmStatusText.textContent = 'Aucun bâtiment OSM dans cet axe (160 m). Vérifiez la vue Satellite.';
      } else {
        dom.osmStatusText.textContent = `${obstaclesOsm.length} obstacle(s) OSM repéré(s) :`;
        obstaclesOsm.forEach((o) => {
          const li = document.createElement('li');
          li.className = `osm-item ${o.bloque ? 'warn' : ''}`;
          const g = document.createElement('span');
          g.textContent = `${o.label} (${Math.round(o.dist)} m)`;
          const d = document.createElement('strong');
          d.textContent = o.bloque ? `⚠️ ${o.info}` : o.info;
          li.appendChild(g);
          li.appendChild(d);
          dom.osmList.appendChild(li);
        });
      }
      mettreAJourObstacles(c);
    } catch (_e) {
      dom.osmStatusText.textContent = 'Serveur OSM indisponible : utilisez la courbe et les repères sur la carte.';
    }
  }

  // --- 8.3 Copier réglages + Partager WhatsApp + Paramètres URL ---
  async function copierReglages() {
    const c = calculerPointageSatellite(etat.lat, etat.lon, etat.satLon);
    const skewTxt = c.skewLnb > 0 ? `+${c.skewLnb.toFixed(1)}` : c.skewLnb.toFixed(1);
    const texte = `Azimut ${c.azimutVrai.toFixed(1)}°, Élévation ${c.elevation.toFixed(1)}°, Skew ${skewTxt}°`;

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(texte);
        afficherToastPro(`✅ Copié : ${texte}`, false);
        return;
      }
    } catch (_e) {
      // Fallback ci-dessous
    }
    window.prompt('Copiez les réglages :', texte);
  }

  function partagerSurWhatsApp() {
    const c = calculerPointageSatellite(etat.lat, etat.lon, etat.satLon);
    const skewTxt = c.skewLnb > 0 ? `+${c.skewLnb.toFixed(1)}` : c.skewLnb.toFixed(1);

    const url = new URL(window.location.href);
    url.searchParams.set('lat', etat.lat.toFixed(5));
    url.searchParams.set('lon', etat.lon.toFixed(5));
    url.searchParams.set('sat', etat.satLon.toFixed(1));

    const satActif = SATELLITES_TOGO.find((s) => Math.abs(s.lon - etat.satLon) < 0.01);
    const nomSat = satActif ? satActif.nom : `Satellite ${formaterSatLon(etat.satLon)}`;

    const message =
      `📡 *Dishpointer Togo* 🇹🇬\n` +
      `Satellite : ${nomSat}\n` +
      `Direction : ${c.direction} à ${c.azimutVrai.toFixed(1)}° (Mag ${c.azimutMagnetique.toFixed(1)}°)\n` +
      `Élévation : ${c.elevation.toFixed(1)}° | Skew LNB : ${skewTxt}°\n` +
      `Position : ${url.toString()}`;

    const waUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(waUrl, '_blank', 'noopener');
  }

  function lireParametresURL() {
    const p = new URLSearchParams(window.location.search);
    const lat = parseFloat(p.get('lat'));
    const lon = parseFloat(p.get('lon'));
    const sat = parseFloat(p.get('sat'));

    if (!Number.isNaN(lat) && !Number.isNaN(lon) && lat >= -85 && lat <= 85 && lon >= -180 && lon <= 180) {
      etat.lat = lat;
      etat.lon = lon;
    }
    if (!Number.isNaN(sat) && sat >= -180 && sat <= 180) {
      etat.satLon = sat;
    }
  }

  function initialiserOutilsPro() {
    dom.compassSensorBtn.addEventListener('click', basculerBoussoleTelephone);

    dom.obstaclesBtn.addEventListener('click', function () {
      etat.obstaclesActifs = !etat.obstaclesActifs;
      this.classList.toggle('active', etat.obstaclesActifs);
      dom.obstaclesDrawer.classList.toggle('hidden', !etat.obstaclesActifs);
      mettreAJourObstacles();
      if (etat.obstaclesActifs && obstaclesOsm.length === 0) {
        scannerBatimentsOSM();
      }
    });

    dom.scanOsmBtn.addEventListener('click', scannerBatimentsOSM);

    dom.antennaHRange.addEventListener('input', function () {
      etat.hauteurAntenneM = parseFloat(this.value) || 3;
      mettreAJourObstacles();
    });

    dom.obstacleDRange.addEventListener('input', function () {
      etat.distanceObstacleM = parseFloat(this.value) || 50;
      mettreAJourObstacles();
    });

    dom.copySettingsBtn.addEventListener('click', copierReglages);
    dom.whatsappShareBtn.addEventListener('click', partagerSurWhatsApp);
  }

  // --------------------------------------------------------------------------
  // 9. Mode Installateur GPS — AR, Étapes guidées & Rapport (Étape 2)
  // --------------------------------------------------------------------------
  const CLE_RAPPORTS = 'dishpointer_tg_rapports_v1';
  let dernierReverseLat = null;
  let dernierReverseLon = null;

  async function resoudreLieuLiveNominatim(lat, lon) {
    if (
      dernierReverseLat !== null &&
      Math.abs(lat - dernierReverseLat) < 0.0015 &&
      Math.abs(lon - dernierReverseLon) < 0.0015
    ) {
      return;
    }
    dernierReverseLat = lat;
    dernierReverseLon = lon;

    try {
      const url = new URL('https://nominatim.openstreetmap.org/reverse');
      url.searchParams.set('format', 'jsonv2');
      url.searchParams.set('lat', String(lat));
      url.searchParams.set('lon', String(lon));
      url.searchParams.set('accept-language', 'fr');

      const rep = await fetch(url.toString(), {
        headers: { Accept: 'application/json' }
      });
      if (!rep.ok) return;
      const data = await rep.json();
      const addr = data.address || {};
      const lieu =
        addr.suburb ||
        addr.neighbourhood ||
        addr.quarter ||
        addr.village ||
        addr.town ||
        addr.city ||
        addr.state;
      if (lieu) {
        etat.liveLieuNom = lieu;
        mettreAJourGuidageInstallateur();
      }
    } catch (_e) {
      // Conserver le libellé par défaut si hors ligne
    }
  }

  function mettreAJourCercleLiveCarte(lat, lon, precision, azimutVrai) {
    if (!map) return;

    if (!cercleLiveUser) {
      cercleLiveUser = L.circle([lat, lon], {
        radius: Math.max(5, precision),
        color: '#0B5FFF',
        weight: 2,
        opacity: 0.85,
        fillColor: '#0B5FFF',
        fillOpacity: 0.22,
        interactive: false
      }).addTo(map);
    } else {
      cercleLiveUser.setLatLng([lat, lon]);
      cercleLiveUser.setRadius(Math.max(5, precision));
    }

    if (!pointLiveUser) {
      pointLiveUser = L.circleMarker([lat, lon], {
        radius: 6,
        color: '#FFFFFF',
        weight: 2,
        fillColor: '#0B5FFF',
        fillOpacity: 1,
        interactive: false
      }).addTo(map);
    } else {
      pointLiveUser.setLatLng([lat, lon]);
    }

    const arriveeLive = calculerPointDestination(lat, lon, azimutVrai, 250);
    if (!ligneVerteLive) {
      ligneVerteLive = L.polyline([[lat, lon], arriveeLive], {
        color: '#00C853',
        weight: 3.5,
        dashArray: '6, 5',
        opacity: 0.9,
        interactive: false
      }).addTo(map);
    } else {
      ligneVerteLive.setLatLngs([[lat, lon], arriveeLive]);
    }
  }

  function nettoyerCouchesLiveCarte() {
    if (!map) return;
    if (cercleLiveUser) {
      map.removeLayer(cercleLiveUser);
      cercleLiveUser = null;
    }
    if (pointLiveUser) {
      map.removeLayer(pointLiveUser);
      pointLiveUser = null;
    }
    if (ligneVerteLive) {
      map.removeLayer(ligneVerteLive);
      ligneVerteLive = null;
    }
  }

  function mettreAJourEtapesGuidees(c) {
    // Étape 1 : automatique dès qu'une position GPS live est reçue
    etat.etapesValidees[1] = etat.liveLat !== null;

    const majBoutonEtape = (num, texte) => {
      const btn = dom[`step${num}Btn`];
      const icon = dom[`step${num}Icon`];
      const txt = dom[`step${num}Text`];
      const fait = Boolean(etat.etapesValidees[num]);
      if (btn) btn.classList.toggle('done', fait);
      if (icon) icon.textContent = fait ? '✅' : '⏳';
      if (txt) txt.textContent = texte;
    };

    majBoutonEtape(1, 'Étape 1 : Position GPS trouvée');
    majBoutonEtape(2, 'Étape 2 : Mets le mât droit');
    majBoutonEtape(3, `Étape 3 : Tourne à ${c.azimutVrai.toFixed(0)}°`);
    majBoutonEtape(4, `Étape 4 : Lève à ${c.elevation.toFixed(0)}° + Cherche le signal`);
  }

  function mettreAJourBoussoleAR(c) {
    const cap = etat.arCapteurActif && etat.arCap !== null ? etat.arCap : null;

    if (cap === null) {
      if (dom.gpsBigRose) dom.gpsBigRose.setAttribute('transform', 'rotate(0 60 60)');
      if (dom.gpsBigArrow) {
        dom.gpsBigArrow.setAttribute('transform', `rotate(${c.azimutVrai.toFixed(1)} 60 60)`);
      }
      dom.gpsArBox.className = 'gps-ar-box state-neutral';
      dom.gpsArStatus.textContent = `🧭 Vise ${c.azimutVrai.toFixed(0)}° (${c.direction})`;
      dom.gpsArSub.textContent = 'Appuie sur « Activer boussole AR » pour le guidage vert/rouge en direct.';
      return;
    }

    // Rotation de la rose et de la flèche par rapport au cap réel du téléphone
    const diff = ((c.azimutVrai - cap + 540) % 360) - 180;
    const absDiff = Math.abs(diff);

    if (dom.gpsBigRose) {
      dom.gpsBigRose.setAttribute('transform', `rotate(${(-cap).toFixed(1)} 60 60)`);
    }
    if (dom.gpsBigArrow) {
      dom.gpsBigArrow.setAttribute('transform', `rotate(${diff.toFixed(1)} 60 60)`);
    }

    dom.gpsArBox.classList.remove('state-neutral', 'state-ok', 'state-warn', 'state-far');
    if (absDiff <= 3) {
      dom.gpsArBox.classList.add('state-ok');
      dom.gpsArStatus.textContent = "✅ BONNE DIRECTION ! BLOQUE L'ANTENNE";
      dom.gpsArSub.textContent = `Alignement parfait (${c.azimutVrai.toFixed(1)}°, écart ${absDiff.toFixed(1)}°).`;
      etat.etapesValidees[3] = true;
    } else if (absDiff <= 30) {
      dom.gpsArBox.classList.add('state-warn');
      dom.gpsArStatus.textContent =
        diff > 0
          ? `➡️ Tourne vers la droite (+${absDiff.toFixed(0)}°)`
          : `⬅️ Tourne vers la gauche (-${absDiff.toFixed(0)}°)`;
      dom.gpsArSub.textContent = `Cap actuel : ${cap.toFixed(0)}° • Cible : ${c.azimutVrai.toFixed(0)}°`;
    } else {
      dom.gpsArBox.classList.add('state-far');
      dom.gpsArStatus.textContent =
        diff > 0
          ? `➡️ Tourne vers la droite (${absDiff.toFixed(0)}°)`
          : `⬅️ Tourne vers la gauche (${absDiff.toFixed(0)}°)`;
      dom.gpsArSub.textContent = `Encore loin de l’axe • Cap ${cap.toFixed(0)}° → Cible ${c.azimutVrai.toFixed(0)}°`;
    }
  }

  function surOrientationAR(e) {
    let cap = null;
    if (typeof e.webkitCompassHeading === 'number') {
      cap = e.webkitCompassHeading;
    } else if (e.alpha !== null) {
      cap = (360 - e.alpha) % 360;
    }
    if (cap !== null && !Number.isNaN(cap)) {
      etat.arCap = cap;
      mettreAJourGuidageInstallateur();
    }
  }

  async function activerBoussoleAR(silencieux) {
    if (etat.arCapteurActif && !silencieux) {
      etat.arCapteurActif = false;
      etat.arCap = null;
      window.removeEventListener('deviceorientationabsolute', surOrientationAR);
      window.removeEventListener('deviceorientation', surOrientationAR);
      dom.gpsArSensorBtn.textContent = '🧭 Activer boussole AR';
      mettreAJourGuidageInstallateur();
      return;
    }

    if (
      typeof DeviceOrientationEvent !== 'undefined' &&
      typeof DeviceOrientationEvent.requestPermission === 'function'
    ) {
      if (silencieux) return; // iOS nécessite un clic explicite sur le bouton
      try {
        const perm = await DeviceOrientationEvent.requestPermission();
        if (perm !== 'granted') {
          dom.gpsArSub.textContent = 'Permission boussole refusée sur cet appareil.';
          return;
        }
      } catch (_err) {
        return;
      }
    }

    if (!('DeviceOrientationEvent' in window)) {
      if (!silencieux) {
        dom.gpsArSub.textContent = 'Capteur magnétique indisponible sur cet appareil.';
      }
      return;
    }

    etat.arCapteurActif = true;
    window.addEventListener('deviceorientationabsolute', surOrientationAR);
    window.addEventListener('deviceorientation', surOrientationAR);
    dom.gpsArSensorBtn.textContent = '🧭 Boussole AR active';
    mettreAJourGuidageInstallateur();
  }

  function mettreAJourGuidageInstallateur() {
    const latUse = etat.liveLat !== null ? etat.liveLat : etat.lat;
    const lonUse = etat.liveLon !== null ? etat.liveLon : etat.lon;
    const c = calculerPointageSatellite(latUse, lonUse, etat.satLon);

    const satActif = SATELLITES_TOGO.find((s) => Math.abs(s.lon - etat.satLon) < 0.01);
    dom.gpsInstSat.textContent = satActif
      ? satActif.nom
      : `Satellite ${formaterSatLon(etat.satLon)}`;

    if (etat.liveLat !== null) {
      dom.gpsLiveBanner.textContent = `📍 Tu es à ${etat.liveLieuNom} — Lat ${latUse.toFixed(4)}, Lon ${lonUse.toFixed(4)} — Précision ${etat.livePrecision}m`;
    }

    // Guidage gros chiffres
    dom.gpsInstAzimut.textContent = `${c.azimutVrai.toFixed(0)}°`;
    dom.gpsInstDir.textContent = `${c.direction} (Mag ${c.azimutMagnetique.toFixed(0)}°)`;

    const elevClamp = Math.max(0, Math.min(90, c.elevation));
    dom.gpsInstElevPhrase.textContent =
      c.elevation > 0
        ? `Lève à ${c.elevation.toFixed(0)}°`
        : 'Satellite sous l’horizon';
    dom.gpsElevFill.style.width = `${((elevClamp / 90) * 100).toFixed(1)}%`;

    const skewVal = c.skewLnb > 0 ? `+${c.skewLnb.toFixed(0)}` : c.skewLnb.toFixed(0);
    dom.gpsInstSkew.textContent = `Tourne à ${skewVal}°`;
    dom.gpsInstSkewSens.textContent =
      c.skewLnb < 0 ? 'Sens anti-horaire (gauche)' : 'Sens horaire (droite)';
    if (dom.gpsLnbRotor) {
      dom.gpsLnbRotor.setAttribute('transform', `rotate(${c.skewLnb.toFixed(1)} 55 55)`);
    }

    dom.gpsInstDist.textContent = `${Math.round(c.distanceKm).toLocaleString('fr-FR')} km`;

    // Mettre à jour AR + 4 étapes + couches carte
    mettreAJourBoussoleAR(c);
    mettreAJourEtapesGuidees(c);

    if (etat.liveLat !== null && etat.liveLon !== null) {
      mettreAJourCercleLiveCarte(
        etat.liveLat,
        etat.liveLon,
        etat.livePrecision,
        c.azimutVrai
      );
    }
  }

  function enregistrerRapportInstallation() {
    const latUse = etat.liveLat !== null ? etat.liveLat : etat.lat;
    const lonUse = etat.liveLon !== null ? etat.liveLon : etat.lon;
    const c = calculerPointageSatellite(latUse, lonUse, etat.satLon);

    etat.etapesValidees[2] = true;
    etat.etapesValidees[3] = true;
    etat.etapesValidees[4] = true;
    mettreAJourEtapesGuidees(c);

    const satActif = SATELLITES_TOGO.find((s) => Math.abs(s.lon - etat.satLon) < 0.01);
    const nomSatCourt = satActif
      ? satActif.nom.split('(')[0].trim()
      : `Sat ${formaterSatLon(etat.satLon)}`;

    const lieu = etat.liveLat !== null ? etat.liveLieuNom : 'Position carte';
    const rapportCourt = `Installation à ${lieu} - ${nomSatCourt} - ${c.azimutVrai.toFixed(0)}° / ${c.elevation.toFixed(0)}° - Réussie`;

    const dateStr = new Date().toLocaleString('fr-FR');
    const entree = {
      rapport: rapportCourt,
      lieu,
      lat: Number(latUse.toFixed(5)),
      lon: Number(lonUse.toFixed(5)),
      satellite: satActif ? satActif.nom : formaterSatLon(etat.satLon),
      azimut: Number(c.azimutVrai.toFixed(1)),
      elevation: Number(c.elevation.toFixed(1)),
      skew: Number(c.skewLnb.toFixed(1)),
      date: dateStr,
      photo: etat.photoNom || null
    };

    try {
      const brut = localStorage.getItem(CLE_RAPPORTS);
      const liste = brut ? JSON.parse(brut) : [];
      const maj = Array.isArray(liste) ? liste : [];
      maj.unshift(entree);
      localStorage.setItem(CLE_RAPPORTS, JSON.stringify(maj.slice(0, 20)));
    } catch (_e) {
      // Ignorer si localStorage bloqué
    }

    etat.dernierRapportTexte =
      `✅ ${rapportCourt}\n` +
      `GPS : ${entree.lat}, ${entree.lon} | Skew : ${entree.skew}°\n` +
      `Date : ${dateStr}` +
      (entree.photo ? `\nPhoto : ${entree.photo}` : '');

    dom.gpsReportText.textContent = rapportCourt;
    dom.gpsReportBox.classList.remove('hidden');
  }

  function demarrerInstallationGPS() {
    etat.installateurGpsActif = true;
    dom.gpsInstallerModal.classList.remove('hidden');
    mettreAJourGuidageInstallateur();

    // Tenter d'activer la boussole AR automatiquement si pas besoin de prompt iOS
    activerBoussoleAR(true);

    if (!('geolocation' in navigator)) {
      dom.gpsLiveBanner.textContent =
        '⚠️ GPS non disponible sur ce navigateur — calcul basé sur le marqueur carte.';
      return;
    }

    if (etat.watchIdGps === null) {
      dom.gpsLiveBanner.textContent =
        '📡 Recherche de votre position GPS en direct...';
      etat.watchIdGps = navigator.geolocation.watchPosition(
        function (pos) {
          etat.liveLat = pos.coords.latitude;
          etat.liveLon = pos.coords.longitude;
          etat.livePrecision = Math.max(5, Math.round(pos.coords.accuracy || 15));

          // Important : on NE déplace PAS le marqueur rouge verrouillé !
          resoudreLieuLiveNominatim(etat.liveLat, etat.liveLon);
          mettreAJourGuidageInstallateur();
        },
        function (err) {
          let msg = 'Signal GPS en direct indisponible.';
          if (err.code === 1) msg = 'Autorisation GPS refusée pour le suivi en direct.';
          else if (err.code === 3) msg = 'GPS lent — sortez à l’extérieur pour plus de précision.';
          dom.gpsLiveBanner.textContent = `⚠️ ${msg}`;
        },
        {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 2000
        }
      );
    }
  }

  function arreterInstallationGPS() {
    etat.installateurGpsActif = false;
    dom.gpsInstallerModal.classList.add('hidden');

    if (etat.watchIdGps !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(etat.watchIdGps);
      etat.watchIdGps = null;
    }
    if (etat.arCapteurActif) {
      etat.arCapteurActif = false;
      etat.arCap = null;
      window.removeEventListener('deviceorientationabsolute', surOrientationAR);
      window.removeEventListener('deviceorientation', surOrientationAR);
      dom.gpsArSensorBtn.textContent = '🧭 Activer boussole AR';
    }
    nettoyerCouchesLiveCarte();
  }

  function initialiserModeInstallateurGPS() {
    if (dom.startInstallBtn) {
      dom.startInstallBtn.addEventListener('click', demarrerInstallationGPS);
    }
    if (dom.gpsCloseBtn) {
      dom.gpsCloseBtn.addEventListener('click', arreterInstallationGPS);
    }
    if (dom.gpsViewMapBtn) {
      dom.gpsViewMapBtn.addEventListener('click', function () {
        dom.gpsInstallerModal.classList.add('hidden');
        if (map && etat.liveLat !== null && etat.liveLon !== null) {
          map.setView([etat.liveLat, etat.liveLon], Math.max(map.getZoom(), 17));
        }
      });
    }
    if (dom.gpsArSensorBtn) {
      dom.gpsArSensorBtn.addEventListener('click', function () {
        activerBoussoleAR(false);
      });
    }

    // Étapes guidées cliquables (2, 3, 4)
    [2, 3, 4].forEach((n) => {
      const btn = dom[`step${n}Btn`];
      if (btn) {
        btn.addEventListener('click', function () {
          etat.etapesValidees[n] = !etat.etapesValidees[n];
          mettreAJourGuidageInstallateur();
        });
      }
    });

    // Photo optionnelle de l'installation
    if (dom.gpsPhotoInput) {
      dom.gpsPhotoInput.addEventListener('change', function () {
        const fichier = this.files && this.files[0];
        if (!fichier) return;
        etat.photoNom = fichier.name;
        const reader = new FileReader();
        reader.onload = function (ev) {
          dom.gpsPhotoPreview.src = ev.target.result;
          dom.gpsPhotoPreview.classList.remove('hidden');
        };
        reader.readAsDataURL(fichier);
      });
    }

    if (dom.gpsSignalFoundBtn) {
      dom.gpsSignalFoundBtn.addEventListener('click', enregistrerRapportInstallation);
    }

    if (dom.gpsCopyReportBtn) {
      dom.gpsCopyReportBtn.addEventListener('click', async function () {
        const txt = etat.dernierRapportTexte || dom.gpsReportText.textContent;
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(txt);
            dom.gpsCopyReportBtn.textContent = '✅ Copié !';
            setTimeout(() => {
              dom.gpsCopyReportBtn.textContent = '📋 Copier le rapport';
            }, 2000);
            return;
          }
        } catch (_e) {
          // Fallback ci-dessous
        }
        window.prompt('Copiez le rapport :', txt);
      });
    }

    if (dom.gpsWaReportBtn) {
      dom.gpsWaReportBtn.addEventListener('click', function () {
        const txt = etat.dernierRapportTexte || dom.gpsReportText.textContent;
        window.open(`https://wa.me/?text=${encodeURIComponent(txt)}`, '_blank', 'noopener');
      });
    }
  }

  // --------------------------------------------------------------------------
  // 10. Démarrage
  // --------------------------------------------------------------------------
  document.addEventListener('DOMContentLoaded', function () {
    lireParametresURL();
    initialiserSatellites();

    // Synchroniser la sélection satellite si ?sat= présent dans l'URL
    const satUrl = SATELLITES_TOGO.find((s) => Math.abs(s.lon - etat.satLon) < 0.01);
    if (satUrl) {
      satelliteSelectionneId = satUrl.id;
      dom.satSelect.value = satUrl.id;
      dom.satUsageNote.textContent = satUrl.usage;
    } else if (etat.satLon !== 36.0) {
      satelliteSelectionneId = 'manuel';
      dom.satSelect.value = 'manuel';
      dom.manualSatBox.classList.remove('hidden');
      dom.manualSatInput.value = etat.satLon.toFixed(1);
      dom.satUsageNote.textContent = `Satellite personnalisé à ${formaterSatLon(etat.satLon)}`;
    }

    initialiserInterface();
    initialiserAdresseEtGPS();
    initialiserOutilsPro();
    initialiserModeInstallateurGPS();
    initialiserCarte();
    mettreAJourEtatVerrou();

    const params = new URLSearchParams(window.location.search);
    if (params.has('lat') && params.has('lon') && map) {
      map.setView([etat.lat, etat.lon], 16);
    }

    mettreAJourResultats();
  });
})();
