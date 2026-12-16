import { useEffect, useEffectEvent } from "react";
import useSound from "use-sound";

import promptStash from "../assets/sounds/prompt-stash.wav";
import messageSend from "../assets/sounds/message-send.wav";
import buttonTap from "../assets/sounds/button-tap.wav";
import buttonCreate from "../assets/sounds/button-create.wav";
import buttonPanel from "../assets/sounds/button-panel.wav";
import buttonPalette from "../assets/sounds/button-palette.wav";
import buttonToggle from "../assets/sounds/button-toggle.wav";
import { useButtonSoundsEnabled, useButtonSoundVolume } from "../hooks/useButtonSoundsEnabled";

export function ButtonSounds() {
  const [enabled] = useButtonSoundsEnabled();
  const [volume] = useButtonSoundVolume();
  const options = { volume: volume / 100, interrupt: true, soundEnabled: enabled && volume > 0 };
  const [stash] = useSound(promptStash, options);
  const [send] = useSound(messageSend, options);
  const [tap] = useSound(buttonTap, options);
  const [create] = useSound(buttonCreate, options);
  const [panel] = useSound(buttonPanel, options);
  const [palette] = useSound(buttonPalette, options);
  const [toggle] = useSound(buttonToggle, options);

  const play = useEffectEvent((sound: typeof tap, pitch = 1) => {
    sound({ playbackRate: pitch * (0.975 + Math.random() * 0.05) });
  });
  const onClick = useEffectEvent((event: MouseEvent) => {
    if (!enabled || !event.isTrusted || !(event.target instanceof Element)) return;
    const control = event.target.closest(
      "button, [role=button], [role=tab], [role=checkbox], [role=switch], [role=menuitem], [role=menuitemcheckbox], [role=option], summary",
    );
    if (!control || control.closest("[disabled], [aria-disabled=true], [data-disabled], [inert]"))
      return;
    if (control.matches('[data-sound="send"]')) return;
    if (control.matches('[data-sound="create"]')) play(create);
    else if (control.matches("[aria-checked], [aria-pressed]"))
      play(toggle, control.matches("[aria-checked=true], [aria-pressed=true]") ? 0.84 : 1.1);
    else if (control.matches("[role=tab], [aria-expanded]")) play(panel);
    else play(tap);
  });

  const onShortcut = useEffectEvent((event: Event) => {
    if (!enabled || !(event instanceof CustomEvent) || typeof event.detail !== "string") return;
    const command = event.detail;
    if (command === "composer.stash") return;
    if (command.startsWith("chat.new")) play(create);
    else if (
      command.startsWith("commandPalette.") ||
      command === "modelPicker.toggle" ||
      command === "composer.host"
    )
      play(palette);
    else if (
      command === "command-center" ||
      command === "sidebar.toggle" ||
      command === "diff.toggle" ||
      command === "threadPanel.toggle" ||
      command.startsWith("rightPanel.")
    )
      play(panel);
    else play(tap);
  });
  const stashed = useEffectEvent(() => play(stash));
  const sent = useEffectEvent(() => play(send));
  const preview = useEffectEvent(() => play(tap));

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- subscribes to user button activations across the app and portalled menus
  useEffect(() => {
    const handleClick = (event: MouseEvent) => onClick(event);
    const handleShortcut = (event: Event) => onShortcut(event);
    const handleStashed = () => stashed();
    const handleSent = () => sent();
    const handlePreview = () => preview();
    document.addEventListener("click", handleClick, true);
    window.addEventListener("t3code:shortcut", handleShortcut);
    window.addEventListener("t3code:prompt-stashed", handleStashed);
    window.addEventListener("t3code:message-sent", handleSent);
    window.addEventListener("t3code:preview-tap", handlePreview);
    return () => {
      document.removeEventListener("click", handleClick, true);
      window.removeEventListener("t3code:shortcut", handleShortcut);
      window.removeEventListener("t3code:prompt-stashed", handleStashed);
      window.removeEventListener("t3code:message-sent", handleSent);
      window.removeEventListener("t3code:preview-tap", handlePreview);
    };
  }, []);

  return null;
}
