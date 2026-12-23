/** Poll the endpoint with exponential backoff. Pause polling while the tab is hidden. */

const MAX_INTERVAL_SEC = 300;

/**
 * Start polling every config.poll seconds and return the polling state.
 * Return null if config.poll is not a positive number.
 */
export function startPolling(config, fetchFn, onData, logger) {
  const baseInterval = config.poll;
  if (!baseInterval || baseInterval <= 0) return null;

  const state = {
    timerId: null,
    listenerRef: null,
    currentInterval: baseInterval,
    stopped: false,
  };

  const _tick = async () => {
    try {
      const data = await fetchFn();
      if (data) {
        state.currentInterval = baseInterval;
        onData(data);
      } else {
        _handleFailure(state, logger, "Poll failed");
      }
    } catch (err) {
      _handleFailure(state, logger, `Poll error: ${err.message}`);
    }

    if (!state.stopped) {
      _scheduleNext(state, _tick);
    }
  };

  const _onVisibilityChange = () => {
    if (state.stopped) return;

    if (document.hidden) {
      _clearTimer(state);
    } else {
      _clearTimer(state);
      _tick();
    }
  };

  state.listenerRef = _onVisibilityChange;
  document.addEventListener("visibilitychange", _onVisibilityChange);

  _scheduleNext(state, _tick);

  return state;
}

/** Stop polling and remove all listeners. */
export function stopPolling(state) {
  if (!state) return;
  state.stopped = true;
  _clearTimer(state);

  if (state.listenerRef) {
    document.removeEventListener("visibilitychange", state.listenerRef);
    state.listenerRef = null;
  }
}

/** Apply backoff and log the reason for the failure. */
function _handleFailure(state, logger, reason) {
  _backoff(state);
  if (logger) logger.log(`${reason}, backing off to ${state.currentInterval}s`);
}

/** Double the current interval up to a maximum of MAX_INTERVAL_SEC seconds. */
function _backoff(state) {
  const doubled = state.currentInterval * 2;
  state.currentInterval = Math.min(doubled, MAX_INTERVAL_SEC);
}

/** Schedule the next tick using setTimeout. */
function _scheduleNext(state, tickFn) {
  state.timerId = setTimeout(tickFn, state.currentInterval * 1000);
}

/** Clear the current timer. */
function _clearTimer(state) {
  if (state.timerId != null) {
    clearTimeout(state.timerId);
    state.timerId = null;
  }
}
