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
    radio: 'M4.5 9h15A1.5 1.5 0 0 1 21 10.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5v-8A1.5 1.5 0 0 1 4.5 9zM6.5 9L17 4M8.5 11.8a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 0 0 0-5.4zM14 12.7h4M14 16.3h4',
    next: 'M5 6v12l9.5-6zM18.5 6v12',
    pause: 'M8.5 5.5v13M15.5 5.5v13',
    close: 'M5.5 5.5l13 13M18.5 5.5l-13 13',
    minus: 'M4.5 12h15',
    /* the car designer */
    pencil: 'M4 20l1-4.5L16.5 4a2.1 2.1 0 0 1 3 0l.5.5a2.1 2.1 0 0 1 0 3L8.5 19zM14.5 6l3.5 3.5',
    undo: 'M8.5 5L4 9.5 8.5 14M4.5 9.5H14a5 5 0 0 1 0 10H9',
    redo: 'M15.5 5L20 9.5 15.5 14M19.5 9.5H10a5 5 0 0 0 0 10h5',
    compare: 'M12 3.5v17M9 6.5H4.5A1.5 1.5 0 0 0 3 8v8a1.5 1.5 0 0 0 1.5 1.5H9M15 6.5h1M19 6.5h.5A1.5 1.5 0 0 1 21 8v.5M21 11.5v1.5M21 16a1.5 1.5 0 0 1-1.5 1.5H19M16 17.5h-1',
    plus: 'M4.5 12h15M12 4.5v15',
    /* a newer version of the game */
    update: 'M12 4v11M7.3 10.5L12 15.2l4.7-4.7M5 19.5h14',
    /* as Safari draws them, for js/install.js */
    share: 'M8.5 9H6v11.5h12V9h-2.5M12 14.5V3M8.5 6.3L12 2.8l3.5 3.5',
    add: 'M6.5 4h11A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5v-11A2.5 2.5 0 0 1 6.5 4zM12 8v8M8 12h8',
    /* the sections of the menu */
    track: 'M7 20a3.5 3.5 0 0 1-3.5-3.5V8A3.5 3.5 0 0 1 7 4.5h9.8a3.7 3.7 0 0 1 0 7.4h-2.3a1.5 1.5 0 0 0 0 3h3.8a2.55 2.55 0 0 1 0 5.1zM9.5 2.5v4',
    wheel: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 10a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4zM3.3 10.5c2.5.3 4.5.7 6.6 1M20.7 10.5c-2.5.3-4.5.7-6.6 1M12 14.4V21',
    car: 'M4.5 11.5l1.7-4.7q.4-1.3 1.8-1.3h8q1.4 0 1.8 1.3l1.7 4.7M4.5 11.5h15q1.5 0 1.5 1.5v4.5H3V13q0-1.5 1.5-1.5zM5.5 17.5v2M18.5 17.5v2M6.5 14.5h2M15.5 14.5h2',
    weather: LOW + 'M7.2 9A3.6 3.6 0 0 1 13.4 6.3M10.5 2v1.3M5 4.3l1 1M16 4.3l-1 1M3.2 9.5h1.4',
    sliders: 'M3.5 7h9M17.5 7h3M3.5 17h3M11.5 17h9M15 4.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM9 14.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
    /* how you drive */
    rove: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM16 8l-2.5 5.5L8 16l2.5-5.5z',
    race: 'M7.5 4h9v5.5a4.5 4.5 0 0 1-9 0zM7.5 5.5h-3c0 3 1 4.7 3.3 5M16.5 5.5h3c0 3-1 4.7-3.3 5M12 14v4M8 20.5q0-2.5 4-2.5t4 2.5z',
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
