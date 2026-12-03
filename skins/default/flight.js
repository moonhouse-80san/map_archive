(() => {
    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
    const advance = (sprite, dt, width, height, speed = 1) => {
        if (sprite.x === null) {
            sprite.x = (width + 180) * sprite.phase - 90;
            sprite.y = clamp(height * (sprite.kind === 'plane' ? 0.3 + sprite.phase % 0.45 : 0.18 + sprite.phase % 0.6), 30, height - 60);
        }
        dt = clamp(dt, 0, 0.05);
        sprite.age += dt;
        const duration = sprite.kind === 'plane' ? 7 : 13;
        const period = sprite.kind === 'plane' ? 25 + sprite.seed : 38 + sprite.seed * 2;
        const progress = (sprite.age + period - duration - 3 - sprite.seed) % period;
        const circle = progress < duration ? (2 * Math.PI / duration) * (1 - Math.cos(2 * Math.PI * progress / duration)) : 0;
        const wander = Math.sin(sprite.age * 0.41 + sprite.seed) * 0.22 + Math.sin(sprite.age * 0.17 + sprite.seed * 2) * 0.13;
        const edge = clamp(Math.max((60 - sprite.x) / 100, (sprite.x - width + 90) / 100, (45 - sprite.y) / 80, (sprite.y - height + 75) / 80), 0, 1);
        const home = Math.atan2(height * 0.5 - sprite.y, width * 0.5 - sprite.x);
        const difference = Math.atan2(Math.sin(home - sprite.heading), Math.cos(home - sprite.heading));
        sprite.heading += ((wander + circle) * (1 - edge) + clamp(difference, -1.6, 1.6) * edge * 1.3) * dt;
        const velocity = (sprite.kind === 'plane' ? 28 : 9) * speed;
        const vx = Math.cos(sprite.heading) * velocity, vy = Math.sin(sprite.heading) * velocity * 0.8;
        sprite.x += vx * dt; sprite.y += vy * dt;
        sprite.angle = Math.atan2(vy, vx) * 180 / Math.PI;
        return sprite;
    };
    window.recordingMapFlight = {advance};
})();
