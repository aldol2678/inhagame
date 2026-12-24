export function createAutoMoveHud({ root, title, detail, cancelButton, resumeButton, getState, onGroundMount }) {
    return function renderPlayerAutoMoveHud() {
        if (!root)
            return false;
        const state = getState();
        const active = state?.active === true;
        const paused = state?.status === "PAUSED";
        const visible = active || paused;
        root.hidden = !visible;
        root.dataset.status = state?.status ?? "IDLE";
        if (visible) {
            if (title)
                title.textContent = `${state.destinationTitle} 자동이동`;
            if (detail)
                detail.textContent = paused ? "일시정지됨 · 현재 위치에서 재개"
                    : state.status === "MOVING" ? (onGroundMount() ? "탈것으로 자동이동 중" : "자동으로 걷는 중") : "경로 준비 중";
            if (cancelButton)
                cancelButton.hidden = !active;
            if (resumeButton)
                resumeButton.hidden = !paused;
        }
        return visible;
    };
}
