export function Hero() {
  return (
    <a className="hero" href="#jogos" aria-label="Apostou, ganhou, Pix na hora. Ver jogos disponíveis">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="hero-athletes" src="/players/prime-arena.jpg" alt="" fetchPriority="high" width="1568" height="672" draggable="false" />
      <h1 className="hero-title">
        <span>APOSTOU</span>
        <strong>GANHOU</strong>
        <span className="hero-pix">
          <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
            <path d="M7 8.6 12.9 2.7a4.4 4.4 0 0 1 6.2 0L25 8.6h-1.9c-1.5 0-2.4.4-3.6 1.6L16 13.8l-3.5-3.6c-1.2-1.2-2.1-1.6-3.6-1.6zM7 23.4l5.9 5.9a4.4 4.4 0 0 0 6.2 0l5.9-5.9h-1.9c-1.5 0-2.4-.4-3.6-1.6L16 18.2l-3.5 3.6c-1.2 1.2-2.1 1.6-3.6 1.6z"/>
            <path d="M5.2 10.6h3.6c.9 0 1.6.3 2.3 1L15 15.5c.6.6 1.4.6 2 0l3.9-3.9c.7-.7 1.4-1 2.3-1h3.6l2.6 2.5a4.1 4.1 0 0 1 0 5.8l-2.6 2.5h-3.6c-.9 0-1.6-.3-2.3-1L17 16.5c-.6-.6-1.4-.6-2 0l-3.9 3.9c-.7.7-1.4 1-2.3 1H5.2l-2.6-2.5a4.1 4.1 0 0 1 0-5.8z"/>
          </svg>
          PIX NA HORA
        </span>
      </h1>
      <span className="age-mark">18+</span>
    </a>
  );
}
