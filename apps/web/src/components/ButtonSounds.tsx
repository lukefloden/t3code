import { useEffect, useEffectEvent } from "react";
import useSound from "use-sound";

import buttonTap from "../assets/sounds/button-tap.wav";
import { useButtonSoundsEnabled } from "../hooks/useButtonSoundsEnabled";

export function ButtonSounds() {
  const [enabled] = useButtonSoundsEnabled();
  const [play] = useSound(buttonTap, { volume: 0.3, interrupt: true, soundEnabled: enabled });
  const onClick = useEffectEvent((event: MouseEvent) => {
    if (!enabled || !event.isTrusted || !(event.target instanceof Element)) return;
    const control = event.target.closest(
      "button, [role=button], [role=tab], [role=checkbox], [role=switch], [role=menuitem], [role=menuitemcheckbox], [role=option], summary",
    );
    if (!control || control.closest("[disabled], [aria-disabled=true], [data-disabled], [inert]"))
      return;
    play();
  });

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- subscribes to user button activations across the app and portalled menus
  useEffect(() => {
    const handleClick = (event: MouseEvent) => onClick(event);
    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, []);

  return null;
}
