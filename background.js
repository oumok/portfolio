(() => {
  const prefersReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = document.createElement("canvas");
  canvas.id = "shapeCanvas";
  Object.assign(canvas.style, {
    position: "fixed",
    top: "0",
    left: "0",
    width: "100%",
    height: "100%",
    zIndex: "-1",
    pointerEvents: "none",
    background: "linear-gradient(to top, #0a0a0a, #111)"
  });
  document.body.appendChild(canvas);

  const ctx = canvas.getContext("2d");
  let width = (canvas.width = window.innerWidth);
  let height = (canvas.height = window.innerHeight);

  // --- Stars ---
  const stars = Array.from({ length: 100 }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    size: Math.random() * 1.8 + 0.8,
    speed: prefersReducedMotion ? 0 : Math.random() * 0.18 + 0.04
  }));

  // --- Subtle building blocks (only on empty background clicks) ---
  const MAX_SHAPES = 35;
  const shapes = [];
  let cursorShape = null;
  const shapeTypes = ["square", "circle", "triangle", "rect"];

  function createShape(x, y, type = null) {
    const size = 26 + Math.random() * 18;
    return {
      x,
      y,
      size,
      type: type || shapeTypes[Math.floor(Math.random() * shapeTypes.length)],
      vy: 0,
      placed: false
    };
  }

  function drawShape(s, alpha = 0.16) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#c7b299";
    ctx.beginPath();
    switch (s.type) {
      case "square":
        ctx.rect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
        break;
      case "circle":
        ctx.arc(s.x, s.y, s.size / 2, 0, Math.PI * 2);
        break;
      case "triangle":
        ctx.moveTo(s.x, s.y - s.size / 2);
        ctx.lineTo(s.x - s.size / 2, s.y + s.size / 2);
        ctx.lineTo(s.x + s.size / 2, s.y + s.size / 2);
        ctx.closePath();
        break;
      case "rect":
        ctx.rect(s.x - s.size / 2, s.y - s.size / 4, s.size, s.size / 2);
        break;
    }
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  document.addEventListener("mousemove", e => {
    if (prefersReducedMotion) return;
    cursorShape = createShape(e.clientX, e.clientY);
  });

  // Ignore clicks inside interactive elements or overlays
  document.addEventListener("click", e => {
    if (prefersReducedMotion || !cursorShape) return;
    const interactive = e.target.closest(
      "a, button, input, .card, .modal, .lightbox, .sticky-nav, .frosted-pane"
    );
    if (interactive) return;

    if (shapes.length >= MAX_SHAPES) shapes.shift();
    shapes.push(createShape(e.clientX, e.clientY, cursorShape.type));
  });

  function updateShapes() {
    const gravity = 0.4;
    shapes.forEach(s => {
      if (!s.placed) {
        s.vy += gravity;
        s.y += s.vy;

        if (s.y + s.size / 2 >= height) {
          s.y = height - s.size / 2;
          s.vy = 0;
          s.placed = true;
        }

        for (let other of shapes) {
          if (other === s || !other.placed) continue;
          const dx = Math.abs(s.x - other.x);
          const dy = (s.y + s.size / 2) - (other.y - other.size / 2);

          if (dx < (s.size / 2 + other.size / 2) * 0.8 && dy > 0 && dy < 10) {
            s.y = other.y - other.size / 2 - s.size / 2;
            s.vy = 0;
            s.placed = true;
          }
        }
      }
    });
  }

  function animate() {
    ctx.clearRect(0, 0, width, height);

    ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
    stars.forEach(star => {
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
      ctx.fill();

      star.y += star.speed;
      if (star.y > height) star.y = 0;
    });

    if (!prefersReducedMotion) {
      updateShapes();
      shapes.forEach(s => drawShape(s, 0.14));
      if (cursorShape) drawShape(cursorShape, 0.08);
      requestAnimationFrame(animate);
    }
  }

  animate();

  window.addEventListener("resize", () => {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
  });
})();
