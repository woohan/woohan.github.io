(() => {
  const models = Array.from(document.querySelectorAll('[data-publications-cat]')).map((cat) => ({
    cat,
    head: cat.querySelector('#head'),
    pupils: Array.from(cat.querySelectorAll('.gaze')),
    currentX: 0,
    currentY: 0,
    targetX: 0,
    targetY: 0,
    velocityX: 0,
    velocityY: 0
  }));

  if (!models.length) return;
  const heading = document.querySelector('.lab-page-heading');
  let inView = true;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const coarsePointer = window.matchMedia('(pointer: coarse)');
  const clamp = (value, minimum, maximum) => (
    Math.min(maximum, Math.max(minimum, value))
  );

  let animationFrame = 0;
  let lastFrameTime = performance.now();
  let mobileIdleTimer = 0;
  let mobileResetTimer = 0;
  let mobileIdleIndex = 0;

  const mobileIdleLooks = [
    { x: -0.32, y: -0.2 },
    { x: 0.18, y: -0.92 },
    { x: 0.42, y: 0.04 },
    { x: 0, y: 0 }
  ];

  // Work in the shared SVG face coordinates at every breakpoint. Keep
  // the chin close to the paw while the eyes can look further down.
  const applyPose = (model) => {
    const {currentX: x, currentY: y} = model;
    model.head.setAttribute('transform',
      `translate(${x * 7} ${y < 0 ? y * 13 : y * 3}) rotate(${x * 5} 0 38)`);
    model.pupils.forEach(eye => {
      eye.setAttribute('transform', `translate(${x * 6.5} ${y * 5})`);
    });
  };

  const requestAnimation = () => {
    if (!inView || document.hidden || reduceMotion.matches || animationFrame) return;
    lastFrameTime = performance.now();
    animationFrame = window.requestAnimationFrame(animate);
  };

  const animate = (time) => {
    animationFrame = 0;
    const elapsed = Math.min(40, time - lastFrameTime);
    const seconds = elapsed / 1000;
    const stiffness = 170;
    const damping = 22;
    let stillMoving = false;

    models.forEach((model) => {
      const accelerationX = (
        (model.targetX - model.currentX) * stiffness
        - model.velocityX * damping
      );
      const accelerationY = (
        (model.targetY - model.currentY) * stiffness
        - model.velocityY * damping
      );

      model.velocityX += accelerationX * seconds;
      model.velocityY += accelerationY * seconds;
      model.currentX += model.velocityX * seconds;
      model.currentY += model.velocityY * seconds;
      applyPose(model);

      if (
        Math.abs(model.targetX - model.currentX) > 0.001
        || Math.abs(model.targetY - model.currentY) > 0.001
        || Math.abs(model.velocityX) > 0.001
        || Math.abs(model.velocityY) > 0.001
      ) {
        stillMoving = true;
      }
    });

    lastFrameTime = time;
    if (stillMoving) {
      animationFrame = window.requestAnimationFrame(animate);
    }
  };

  const setTargets = (clientX, clientY) => {
    if (!inView || reduceMotion.matches) return;

    models.forEach((model) => {
      const rect = model.cat.getBoundingClientRect();
      if (!rect.width || !rect.height || rect.bottom < 0 || rect.top > innerHeight) return;

      const headX = rect.left + rect.width * 101 / 420;
      const headY = rect.top + rect.height * 95 / 216;
      model.targetX = clamp(
        (clientX - headX) / Math.max(window.innerWidth * 0.3, rect.width * 1.9),
        -1,
        1
      );
      model.targetY = clamp(
        (clientY - headY) / Math.max(window.innerHeight * 0.32, rect.height * 2.1),
        -1,
        1
      );
    });

    requestAnimation();
  };

  const resetGaze = () => {
    models.forEach((model) => {
      model.targetX = 0;
      model.targetY = 0;
    });
    requestAnimation();
  };

  const resetImmediately = () => {
    if (animationFrame) {
      window.cancelAnimationFrame(animationFrame);
      animationFrame = 0;
    }

    models.forEach((model) => {
      model.currentX = 0;
      model.currentY = 0;
      model.targetX = 0;
      model.targetY = 0;
      model.velocityX = 0;
      model.velocityY = 0;
      applyPose(model);
    });
  };

  const startMobileIdle = () => {
    window.clearInterval(mobileIdleTimer);
    mobileIdleTimer = 0;

    if (!inView || !coarsePointer.matches || reduceMotion.matches || document.hidden) {
      resetGaze();
      return;
    }

    mobileIdleTimer = window.setInterval(() => {
      mobileIdleIndex = (mobileIdleIndex + 1) % mobileIdleLooks.length;
      const look = mobileIdleLooks[mobileIdleIndex];
      models.forEach((model) => {
        model.targetX = look.x;
        model.targetY = look.y;
      });
      requestAnimation();
    }, 2600);
  };

  const blink = (model) => {
    model.cat.classList.add('is-blinking');
    model.openTimer = window.setTimeout(() => model.cat.classList.remove('is-blinking'), 230);
    model.blinkTimer = window.setTimeout(() => blink(model), 2500 + Math.random() * 3400);
  };

  models.forEach((model) => {
    const cat = model.cat;
    let greeting = 0;
    cat.addEventListener('click', () => {
      const gesture = reduceMotion.matches ? 'is-blinking' : greeting++ % 2 ? 'reach' : 'nestle';
      cat.classList.remove('reach', 'nestle', 'is-blinking');
      cat.classList.add(gesture);
      clearTimeout(model.petTimer);
      model.petTimer = setTimeout(() => cat.classList.remove(gesture), reduceMotion.matches ? 280 : 1550);
    });
    cat.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      if (!event.repeat) cat.dispatchEvent(new Event('click'));
    });
  });

  document.addEventListener('pointermove', (event) => {
    if (!coarsePointer.matches) {
      setTargets(event.clientX, event.clientY);
    }
  }, { passive: true });

  document.addEventListener('pointerdown', (event) => {
    if (!coarsePointer.matches) return;
    window.clearTimeout(mobileResetTimer);
    setTargets(event.clientX, event.clientY);
    mobileResetTimer = window.setTimeout(resetGaze, 1800);
  }, { passive: true });

  document.documentElement.addEventListener('pointerleave', resetGaze, { passive: true });
  window.addEventListener('blur', resetGaze);
  window.addEventListener('resize', resetGaze, { passive: true });
  const handleMediaChange = () => {
    resetImmediately();
    clearTimeout(mobileResetTimer);
    heading.classList.toggle('offscreen', !inView || document.hidden);
    models.forEach((model, index) => {
      clearTimeout(model.blinkTimer);
      clearTimeout(model.openTimer);
      clearTimeout(model.petTimer);
      model.cat.classList.remove('is-blinking', 'reach', 'nestle');
      if (inView && !document.hidden && !reduceMotion.matches) {
        model.blinkTimer = window.setTimeout(() => blink(model), 1500 + index * 480);
      }
    });
    startMobileIdle();
  };
  document.addEventListener('visibilitychange', handleMediaChange);

  // Long lists can be entered directly via a fragment far below the scene.
  new IntersectionObserver(([entry]) => {
    if (inView === entry.isIntersecting) return;
    inView = entry.isIntersecting;
    handleMediaChange();
  }).observe(heading);

  if (coarsePointer.addEventListener) {
    coarsePointer.addEventListener('change', handleMediaChange);
    reduceMotion.addEventListener('change', handleMediaChange);
  } else {
    coarsePointer.addListener(handleMediaChange);
    reduceMotion.addListener(handleMediaChange);
  }

  handleMediaChange();
})();
