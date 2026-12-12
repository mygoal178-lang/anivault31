/**
 * VAST / IMA pre-roll helper for AniVault
 * AdCash In-stream Video zone: 12545122
 */

export const ADCASH_VAST_URL =
  "https://youradexchange.com/video/select.php?r=12545122";

declare global {
  interface Window {
    google?: any;
  }
}

export type VastAdCallbacks = {
  onAdStarted?: () => void;
  onAdCompleted?: () => void;
  onAdSkipped?: () => void;
  onAdError?: (err: any) => void;
};

/**
 * Plays a VAST pre-roll inside the given adContainer element.
 * Falls back gracefully if IMA is not available or the ad fails.
 */
export function playVastPreRoll(
  adContainer: HTMLElement,
  videoElement: HTMLVideoElement | null,
  callbacks: VastAdCallbacks = {}
): () => void {
  const { onAdStarted, onAdCompleted, onAdSkipped, onAdError } = callbacks;

  let destroyed = false;
  const cleanup = () => {
    destroyed = true;
    try {
      adContainer.innerHTML = "";
    } catch {}
  };

  if (!window.google?.ima) {
    console.warn("[AniVault Ads] Google IMA SDK not loaded – skipping pre-roll");
    onAdError?.(new Error("IMA SDK missing"));
    onAdCompleted?.();
    return cleanup;
  }

  try {
    const ima = window.google.ima;

    const adDisplayContainer = new ima.AdDisplayContainer(
      adContainer,
      videoElement || undefined
    );
    adDisplayContainer.initialize();

    const adsLoader = new ima.AdsLoader(adDisplayContainer);

    adsLoader.addEventListener(
      ima.AdsManagerLoadedEvent.Type.ADS_MANAGER_LOADED,
      (event: any) => {
        if (destroyed) return;

        const adsManager = event.getAdsManager(videoElement || adContainer);

        adsManager.addEventListener(ima.AdEvent.Type.STARTED, () => {
          onAdStarted?.();
        });

        adsManager.addEventListener(ima.AdEvent.Type.COMPLETE, () => {
          onAdCompleted?.();
          cleanup();
        });

        adsManager.addEventListener(ima.AdEvent.Type.SKIPPED, () => {
          onAdSkipped?.();
          onAdCompleted?.();
          cleanup();
        });

        adsManager.addEventListener(ima.AdEvent.Type.ALL_ADS_COMPLETED, () => {
          onAdCompleted?.();
          cleanup();
        });

        adsManager.addEventListener(ima.AdErrorEvent.Type.AD_ERROR, (e: any) => {
          console.warn("[AniVault Ads] Ad error:", e?.getError?.());
          onAdError?.(e);
          onAdCompleted?.();
          cleanup();
        });

        try {
          const width = adContainer.clientWidth || 640;
          const height = adContainer.clientHeight || 360;
          adsManager.init(width, height, ima.ViewMode.NORMAL);
          adsManager.start();
        } catch (err) {
          console.warn("[AniVault Ads] Failed to start adsManager", err);
          onAdError?.(err);
          onAdCompleted?.();
          cleanup();
        }
      },
      false
    );

    adsLoader.addEventListener(
      ima.AdErrorEvent.Type.AD_ERROR,
      (e: any) => {
        console.warn("[AniVault Ads] AdsLoader error", e?.getError?.());
        onAdError?.(e);
        onAdCompleted?.();
        cleanup();
      },
      false
    );

    const adsRequest = new ima.AdsRequest();
    adsRequest.adTagUrl = ADCASH_VAST_URL;
    adsRequest.linearAdSlotWidth = adContainer.clientWidth || 640;
    adsRequest.linearAdSlotHeight = adContainer.clientHeight || 360;
    adsRequest.nonLinearAdSlotWidth = adContainer.clientWidth || 640;
    adsRequest.nonLinearAdSlotHeight = adContainer.clientHeight || 150;

    adsLoader.requestAds(adsRequest);
  } catch (err) {
    console.warn("[AniVault Ads] Exception while setting up VAST", err);
    onAdError?.(err);
    onAdCompleted?.();
    cleanup();
  }

  return cleanup;
}
