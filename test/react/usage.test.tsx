import { act, render } from "@testing-library/react";
import { StrictMode } from "react";
import { describe, expect, it, vi } from "vitest";
import { ConsentGatedUsageProvider, createUseTrackFeature } from "../../src/react";

const FEATURES = ["page.home"] as const;
const useTrackFeature = createUseTrackFeature<(typeof FEATURES)[number]>();

const Probe = () => {
  const track = useTrackFeature();
  track("page.home");
  return <span>ok</span>;
};

const config = { app: "notes", key: "k", features: FEATURES };

describe("ConsentGatedUsageProvider", () => {
  it("renders children and tracks nothing without endpoint or consent", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const view = render(
      <StrictMode>
        <ConsentGatedUsageProvider allowed={false} config={config}>
          <Probe />
        </ConsentGatedUsageProvider>
      </StrictMode>
    );
    expect(view.getByText("ok")).toBeTruthy();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("switches on and off with consent without throwing", () => {
    const view = render(
      <ConsentGatedUsageProvider allowed={false} config={config}>
        <Probe />
      </ConsentGatedUsageProvider>
    );
    act(() => {
      view.rerender(
        <ConsentGatedUsageProvider allowed config={config}>
          <Probe />
        </ConsentGatedUsageProvider>
      );
    });
    act(() => {
      view.rerender(
        <ConsentGatedUsageProvider allowed={false} config={config}>
          <Probe />
        </ConsentGatedUsageProvider>
      );
    });
    expect(view.getByText("ok")).toBeTruthy();
  });
});
