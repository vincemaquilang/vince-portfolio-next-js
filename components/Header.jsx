'use client';

export default function Header() {
  const openMenu = () => {
    document.querySelector('.overlay-menu')?.classList.add('show');
  };

  return (
    <header>
      <div className="logo-area">
        <a href="#home" className="logo">
          <span className="size-sm mb-0 font-weight-bold pl-3 text-dark text-left">
            V<span className="base-color">ince</span>
          </span>
        </a>
      </div>
      <div className="header-info-area">
        <a
          className="overlay-menu-toggler lni-menu size-md"
          href="#!"
          onClick={(e) => {
            e.preventDefault();
            openMenu();
          }}
          aria-label="Open menu"
        ></a>
      </div>
    </header>
  );
}
