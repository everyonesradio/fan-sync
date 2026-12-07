import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import Home from "@/pages";

vi.mock("@/utils/trpc", () => ({
  api: {
    artists: {
      search: {
        useQuery: () => ({ data: undefined, isFetching: false, error: null }),
      },
      ensure: { useMutation: () => ({ mutateAsync: vi.fn() }) },
    },
  },
}));
vi.mock("next/router", () => ({ useRouter: () => ({ push: vi.fn() }) }));

describe("Home", () => {
  it("leads with the promise and the artist search", () => {
    render(<Home />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toMatch(
      /Prove/i
    );
    expect(screen.getByRole("combobox")).toBeDefined();
    expect(screen.getByText(/Talk to us/)).toBeDefined();
  });
});
