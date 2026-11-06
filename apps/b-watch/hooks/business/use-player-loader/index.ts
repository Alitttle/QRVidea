import { loadScript } from "@just4/load-script";
import { useProjectEnv } from "~/hooks/use-project-env";
import type { VodPlayerCtor } from "~/interface/player";

let promiser: Promise<VodPlayerCtor> | undefined;

export const usePlayerLoader = () => {
  const { getProjectEnv } = useProjectEnv();

  function loadPlayer() {
    if (window.VodPlayer) {
      return Promise.resolve(window.VodPlayer);
    }

    if (!promiser) {
      promiser = new Promise((resolve, reject) => {
        (async () => {
          try {
            const scriptUrl = getProjectEnv('NUXT_PUBLIC_PLAYER_SCRIPT_URL');
            if (scriptUrl) {
              await loadScript(scriptUrl);
            }
            if (window.VodPlayer) {
              resolve(window.VodPlayer);
            } else {
              reject(new Error('VodPlayer not found'));
            }
          } catch (error) {
            reject(error);
          }
        })();
      });
    }

    return promiser;
  }

  return {
    loadPlayer,
  };
};
