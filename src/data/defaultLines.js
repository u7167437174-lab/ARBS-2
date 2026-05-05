// Default seeded line: LS013 Brescia <-> Cremona

export const LS013 = {
  line: 'LS013',
  description: 'Brescia - Manerbio - Pontevico - Cremona',
  source: 'seed',
  directions: [
    {
      id: 'BS_CR',
      label: 'BRESCIA → CREMONA',
      stops: [
        { id: 1, name: 'Brescia - Autostazione', lat: 45.5416, lon: 10.2118 },
        { id: 2, name: 'Brescia - Largo Torrelunga', lat: 45.5398, lon: 10.2145 },
        { id: 3, name: 'Brescia - Metro Volta', lat: 45.5372, lon: 10.2198 },
        { id: 4, name: 'San Zeno - via Diaz 220', lat: 45.5051, lon: 10.2198 },
        { id: 5, name: 'Poncarale - Chiaviche', lat: 45.4912, lon: 10.2201 },
        { id: 6, name: 'Bagnolo Mella - Stazione', lat: 45.4312, lon: 10.1789 },
        { id: 7, name: 'Manerbio - Piazza Italia', lat: 45.3572, lon: 10.1401 },
        { id: 8, name: 'Bassano - via Mazzini', lat: 45.3121, lon: 10.1198 },
        { id: 9, name: 'Bassano - Bettolino Sud', lat: 45.3098, lon: 10.1187 },
        { id: 10, name: "Pontevico - Piazza Mazzini", lat: 45.2712, lon: 10.0901 },
        { id: 11, name: "Robecco d'Oglio", lat: 45.2534, lon: 10.0712 },
        { id: 12, name: "Corte de' Frati", lat: 45.2201, lon: 10.0534 },
        { id: 13, name: 'Pozzaglio - via Roma', lat: 45.2089, lon: 10.0423 },
        { id: 14, name: 'Cremona - via Brescia', lat: 45.1398, lon: 10.0312 },
        { id: 15, name: 'Cremona - Autostazione', lat: 45.1334, lon: 10.0234 }
      ],
      trips: [
        { id: 'K214', type: 'FER', days: '123456', times: ['06:15','06:20','06:25','06:34','06:37','06:42','06:50','06:55','06:57','07:05','07:07',null,'07:17','07:28','07:17'] },
        { id: '32S02N', type: 'SCO', days: '123456', times: ['08:25','08:30','08:35','08:44','08:47','08:52','09:00','09:05','09:07','09:15','09:17',null,'09:27','09:38','09:27'] },
        { id: '32S02', type: 'VSCO', days: '123456', times: ['10:25','10:30','10:35','10:44','10:47','10:52','11:00','11:05','11:07','11:15','11:17',null,'11:27','11:38','11:27'] },
        { id: '32C02', type: 'FER', days: '123456', times: ['11:25','11:30','11:35','11:44','11:47','11:52','12:00','12:05','12:07','12:15','12:17',null,'12:27','12:38','12:27'] },
        { id: '32S18', type: 'FER', days: '123456', times: ['16:25','16:30','16:35','16:44','16:47','16:52','17:00','17:05','17:07','17:15','17:17',null,'17:27','17:38','17:27'] },
        { id: 'K214b', type: 'FER', days: '123456', times: ['18:25','18:30','18:35','18:44','18:47','18:52','19:00','19:05','19:07','19:15','19:17',null,'19:27','19:38','19:27'] }
      ]
    },
    {
      id: 'CR_BS',
      label: 'CREMONA → BRESCIA',
      stops: [
        { id: 1, name: 'Cremona - Autostazione', lat: 45.1334, lon: 10.0234 },
        { id: 2, name: 'Cremona - via Brescia', lat: 45.1398, lon: 10.0312 },
        { id: 3, name: 'Pozzaglio - via Roma', lat: 45.2089, lon: 10.0423 },
        { id: 4, name: "Corte de' Frati", lat: 45.2201, lon: 10.0534 },
        { id: 5, name: "Robecco d'Oglio", lat: 45.2534, lon: 10.0712 },
        { id: 6, name: 'Pontevico - Piazza Mazzini', lat: 45.2712, lon: 10.0901 },
        { id: 7, name: 'Bassano - Bettolino Sud', lat: 45.3098, lon: 10.1187 },
        { id: 8, name: 'Bassano - via Mazzini', lat: 45.3121, lon: 10.1198 },
        { id: 9, name: 'Manerbio - Piazza Italia', lat: 45.3572, lon: 10.1401 },
        { id: 10, name: 'Bagnolo Mella - Stazione', lat: 45.4312, lon: 10.1789 },
        { id: 11, name: 'Poncarale - Chiaviche', lat: 45.4912, lon: 10.2201 },
        { id: 12, name: 'San Zeno - via Diaz 85', lat: 45.5051, lon: 10.2198 },
        { id: 13, name: 'Brescia - Metro Volta', lat: 45.5372, lon: 10.2198 },
        { id: 14, name: 'Brescia - via XXV Aprile', lat: 45.5389, lon: 10.2167 },
        { id: 15, name: 'Brescia - Autostazione', lat: 45.5416, lon: 10.2118 }
      ],
      trips: [
        { id: 'K214r1', type: 'FER', days: '123456', times: ['05:55','05:57','06:08',null,'06:18','06:25','06:33','06:35','06:41','06:46','06:52','06:56','07:04','07:11','07:15'] },
        { id: '32A01', type: 'FER', days: '123456', times: ['06:45','06:47','06:58',null,'07:08','07:10','07:33','07:35','07:41','07:46','07:52','07:56','08:04','08:11','08:15'] },
        { id: '32S09', type: 'FER', days: '123456', times: ['07:50','07:52','08:03',null,'08:13','08:15','08:23','08:25','08:31','08:36','08:42','08:46','08:54','09:01','09:05'] },
        { id: '32C19', type: 'FER', days: '123456', times: ['14:10','14:12','14:23',null,'14:33','14:35','14:43','14:45','14:51','14:56','15:02','15:06','15:14','15:21','15:25'] },
        { id: 'K214r3', type: 'FER', days: '123456', times: ['17:00','17:02','17:13',null,'17:23','17:25','17:33','17:35','17:41','17:46','17:52','17:56','18:04','18:11','18:15'] },
        { id: 'K214r4', type: 'FER', days: '123456', times: ['18:45','18:47','18:58','19:07','19:18','19:20','19:33','19:35','19:41','19:46','19:52','19:56','20:04','20:11','20:15'] }
      ]
    }
  ]
};

export const DEFAULT_LINES = [LS013];
