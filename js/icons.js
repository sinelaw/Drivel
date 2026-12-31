/* The icon set: thin engraved lines on a 24 by 24 grid, drawn in the colour of the words beside them. How thick and how large they are is in css/parts.css.
   An element with data-icon="camera" gets that icon in front of what it holds. node test/icons.js checks and pictures them all. */
(function () {
  const CLOUD = 'M7 15.5a3.75 3.75 0 0 1-.3-7.5 5.5 5.5 0 0 1 10.6 1.1 3.25 3.25 0 0 1-.3 6.4z', LOW = 'M8 18a3.2 3.2 0 0 1-.2-6.4 4.6 4.6 0 0 1 8.9.9A2.8 2.8 0 0 1 16.5 18z';
  /** const SET: Dict<String> */
  const SET = {
    /* while driving */
    camera: 'M4.5 7.5h3L9 5h6l1.5 2.5h3A1.5 1.5 0 0 1 21 9v8.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5V9a1.5 1.5 0 0 1 1.5-1.5zM12 9.3a3.7 3.7 0 1 0 0 7.4 3.7 3.7 0 0 0 0-7.4z',
    rewind: 'M11.5 6v12L3 12zM20.5 6v12L12 12z',
    reset: 'M4.5 12a7.5 7.5 0 1 0 2.3-5.4L4.5 8.9M4.5 4.3v4.6h4.6',
    pause: 'M8.5 5.5v13M15.5 5.5v13',
    close: 'M5.5 5.5l13 13M18.5 5.5l-13 13',
    minus: 'M4.5 12h15',
    plus: 'M4.5 12h15M12 4.5v15',
    /* the sections of the menu */
    track: 'M7 20a3.5 3.5 0 0 1-3.5-3.5V8A3.5 3.5 0 0 1 7 4.5h9.8a3.7 3.7 0 0 1 0 7.4h-2.3a1.5 1.5 0 0 0 0 3h3.8a2.55 2.55 0 0 1 0 5.1zM9.5 2.5v4',
    wheel: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 10a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4zM3.3 10.5c2.5.3 4.5.7 6.6 1M20.7 10.5c-2.5.3-4.5.7-6.6 1M12 14.4V21',
    car: 'M4.5 11.5l1.7-4.7q.4-1.3 1.8-1.3h8q1.4 0 1.8 1.3l1.7 4.7M4.5 11.5h15q1.5 0 1.5 1.5v4.5H3V13q0-1.5 1.5-1.5zM5.5 17.5v2M18.5 17.5v2M6.5 14.5h2M15.5 14.5h2',
    weather: LOW + 'M7.2 9A3.6 3.6 0 0 1 13.4 6.3M10.5 2v1.3M5 4.3l1 1M16 4.3l-1 1M3.2 9.5h1.4',
    sliders: 'M3.5 7h9M17.5 7h3M3.5 17h3M11.5 17h9M15 4.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM9 14.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
    /* how you drive */
    rove: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM16 8l-2.5 5.5L8 16l2.5-5.5z',
    race: 'M7.5 4h9v5.5a4.5 4.5 0 0 1-9 0zM7.5 5.5h-3c0 3 1 4.7 3.3 5M16.5 5.5h3c0 3-1 4.7-3.3 5M12 14v4M8 20.5q0-2.5 4-2.5t4 2.5z',
    /* how real it is: the car as it is, with more grip, and between walls too */
    real: 'M4.5 11.5l1.7 -4.7q0.4 -1.3 1.8 -1.3h8q1.4 0 1.8 1.3l1.7 4.7M4.5 11.5h15q1.5 0 1.5 1.5v4.5H3V13q0 -1.5 1.5 -1.5zM5.5 17.5v2M18.5 17.5v2M6.5 14.5h2M15.5 14.5h2',
    arcade: 'M3.6 13.4l1.36 -3.76q0.32 -1.04 1.44 -1.04h6.4q1.12 0 1.44 1.04l1.36 3.76M3.6 13.4h12q1.2 0 1.2 1.2v3.6H2.4V14.6q0 -1.2 1.2 -1.2zM4.4 18.2v1.6M14.8 18.2v1.6M19 2.5v6M16 5.5h6',
    easy: 'M7.35 11.83l1.05 -2.91q0.25 -0.81 1.12 -0.81h4.96q0.87 0 1.12 0.81l1.05 2.91M7.35 11.83h9.3q0.93 0 0.93 0.93v2.79H6.42V12.76q0 -0.93 0.93 -0.93zM7.97 15.55v1.24M16.03 15.55v1.24M4.5 4L2.5 20M19.5 4l2 16',
    /* the weather, by the names in js/weather.js */
    clear: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4',
    blustery: 'M3 9h10.5a2.75 2.75 0 1 0-2.6-3.7M3 13h15.5a2.75 2.75 0 1 1-2.6 3.7M3 17h8a2 2 0 1 1-1.9 2.7',
    rain: CLOUD + 'M8.5 18l-1 3M12.5 18l-1 3M16.5 18l-1 3',
    storm: CLOUD + 'M12.7 12l-2.7 4.5h3.5L11 21.5',
    fog: 'M5.2 11.5a3.75 3.75 0 0 1 1.5-6 5.5 5.5 0 0 1 10.6 1.1 3.25 3.25 0 0 1 1.9 4.9M3 14.5h18M5.5 17.5h13M8 20.5h8',
    snow: 'M12 3L12 21M19.8 7.5L4.2 16.5M19.8 16.5L4.2 7.5M9.8 4.5L12 6.4L14.2 4.5M17.4 6.3L16.8 9.2L19.6 10.2M19.6 13.8L16.8 14.8L17.4 17.7M14.2 19.5L12 17.6L9.8 19.5M6.6 17.7L7.2 14.8L4.4 13.8M4.4 10.2L7.2 9.2L6.6 6.3',
    mixed: 'M8 16a3.2 3.2 0 0 1-.2-6.4 4.6 4.6 0 0 1 8.9.9 2.8 2.8 0 0 1-.2 5.5zM7.2 7A3.6 3.6 0 0 1 13.4 4.3M10.5 1v1M5 2.8l.8.8M3.2 7.5h1.4M9.5 18.5l-1 3M14.5 18.5l-1 3'
  };
  /** function svg(name: String) => String */
  const svg = name => { const d = SET[name]; if (!d) throw new Error(`no icon is called ${name}`); return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`; };
  for (const e of document.querySelectorAll('[data-icon]')) e.insertAdjacentHTML('afterbegin', svg(e.dataset.icon || ''));
  window.Icons = { SET, svg };
})();
