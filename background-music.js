/* One native audio element for the wardrobe and the garden. */
(() => {
  'use strict';
  const titles = ['花窗小调', '柳岸摇舟', '月下小星星'];
  const level = .75;
  const quietAfterSpeech = 900;
  const fadeIn = 540;

  function create({sources, settings, save, notify}) {
    const toggleButtons = [...document.querySelectorAll('[data-bgm-toggle]')];
    const trackNames = [...document.querySelectorAll('[data-bgm-title]')];
    const checkbox = document.getElementById('music-setting');
    const picker = document.getElementById('music-track');
    const rest = document.getElementById('break-dialog');
    const interruptions = new Set();
    let player, loaded = -1, objectUrl = '', activated = false, away = false;
    let ticket = 0, starting = false, resumeTimer, fadeTimer;

    function refresh() {
      // A saved preference still needs a first gesture after a reload or device lock.
      const enabled = settings.music && activated;
      for (const button of toggleButtons) {
        button.setAttribute('aria-pressed', String(enabled));
        button.setAttribute('aria-label', enabled ? '关闭背景音乐' : '听音乐');
        button.querySelector('[data-bgm-action]').textContent = enabled ? '关音乐' : '听音乐';
      }
      trackNames.forEach(node => { node.textContent = titles[settings.musicTrack]; });
      checkbox.checked = settings.music;
      picker.value = String(settings.musicTrack);
    }

    function eligible() {
      return settings.music && activated && !away && !document.hidden && !interruptions.size;
    }

    function showPlaying(playing) {
      for (const button of toggleButtons) button.toggleAttribute('data-bgm-playing', playing);
    }

    function pause() {
      clearTimeout(resumeTimer);
      clearInterval(fadeTimer);
      ticket++;
      starting = false;
      player?.pause();
      showPlaying(false);
    }

    function failed() {
      pause();
      loaded = -1;
      settings.music = false;
      save();
      refresh();
      notify('这首音乐暂时没播出来，点「听音乐」可以再试。');
    }

    function nativeSource(source) {
      if (objectUrl) { URL.revokeObjectURL(objectUrl); objectUrl = ''; }
      if (!source.startsWith('data:') || !URL.createObjectURL) return source;
      // A short-lived blob also gives offline WebKit a seekable local MP3.
      const binary = atob(source.slice(source.indexOf(',') + 1));
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      objectUrl = URL.createObjectURL(new Blob([bytes], {type:'audio/mpeg'}));
      return objectUrl;
    }

    function start() {
      if (!eligible()) return;
      const index = settings.musicTrack;
      if (loaded === index && (starting || !player.paused)) return;
      const request = ++ticket;
      starting = true;
      try {
        if (!player) {
          player = new Audio();
          player.dataset.backgroundMusic = 'true';
          player.preload = 'none';
          player.loop = true;
          player.addEventListener('playing', () => showPlaying(eligible() && !player.paused));
          player.addEventListener('waiting', () => showPlaying(false));
          player.addEventListener('pause', () => { if (player.paused) showPlaying(false); });
          player.addEventListener('error', () => {
            if (player.error && eligible() && loaded === settings.musicTrack) failed();
          });
        }
        if (loaded !== index) {
          if (!sources?.[index]) throw Error('missing music');
          player.src = nativeSource(sources[index]);
          loaded = index;
        }
        player.volume = 0;
        player.play().then(() => {
          if (request !== ticket) return;
          starting = false;
          clearInterval(fadeTimer);
          const began = performance.now();
          fadeTimer = setInterval(() => {
            const progress = Math.min(1, (performance.now() - began) / fadeIn);
            player.volume = level * progress * progress * (3 - 2 * progress);
            if (progress === 1) clearInterval(fadeTimer);
          }, 32);
        }).catch(error => {
          if (request !== ticket) return;
          starting = false;
          // A browser may require a fresh tap after the device is unlocked.
          if (error.name === 'NotAllowedError') { activated = false; refresh(); return; }
          if (error.name !== 'AbortError') failed();
        });
      } catch { failed(); }
    }

    function sync(delay = 0) {
      clearTimeout(resumeTimer);
      if (!eligible()) { pause(); return; }
      if (delay) resumeTimer = setTimeout(start, delay);
      else start();
    }

    function interrupt(reason, active) {
      if (interruptions.has(reason) === active) return;
      if (active) interruptions.add(reason);
      else interruptions.delete(reason);
      // A child often chooses the next item just after hearing its name.
      // Keep music out of the short gap and resume from the same bar.
      const resumeDelay = reason === 'voice' ? quietAfterSpeech : 400;
      sync(active ? 0 : resumeDelay);
    }

    function choose(enabled, index = settings.musicTrack) {
      if (index !== settings.musicTrack) pause();
      settings.music = enabled;
      settings.musicTrack = index;
      activated = true;
      save();
      refresh();
      sync();
    }

    toggleButtons.forEach(button => button.addEventListener('click', () => choose(!activated || !settings.music)));
    document.querySelectorAll('[data-bgm-next]').forEach(button => {
      button.addEventListener('click', () => choose(true, (settings.musicTrack + 1) % titles.length));
    });
    checkbox.addEventListener('change', () => choose(checkbox.checked));
    picker.addEventListener('change', () => choose(true, Number(picker.value)));
    function activate(event) {
      if (activated || event.target?.closest?.('[data-bgm-toggle], [data-bgm-next], #music-setting, #music-track')) return;
      if (event.type === 'keydown' && !['Enter',' '].includes(event.key)) return;
      activated = true;
      if (settings.music) refresh();
      sync();
    }
    document.addEventListener('click', activate);
    document.addEventListener('keydown', activate);
    document.addEventListener('visibilitychange', () => sync(document.hidden ? 0 : 400));
    window.addEventListener('pagehide', () => { away = true; pause(); });
    window.addEventListener('pageshow', () => { away = false; sync(400); });
    rest.addEventListener('garden-rest', () => interrupt('rest', true));
    rest.addEventListener('close', () => { if (!rest.open) interrupt('rest', false); });
    refresh();
    return {
      setVoice(active) { interrupt('voice', active); },
      setListening(active) { interrupt('lesson', active); }
    };
  }

  window.PrincessBackgroundMusic = Object.freeze({create});
})();
