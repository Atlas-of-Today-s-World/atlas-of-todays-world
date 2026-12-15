import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { COOKIE_CONSENT_KEY } from "@/config/cookies";
import { CookieNotice } from "./CookieNotice";

const meta = {
  title: "atlas/Cookie notice",
  component: CookieNotice,
  // Reset the stored analytics choice for the story.
  beforeEach: () => {
    try {
      localStorage.removeItem(COOKIE_CONSENT_KEY);
    } catch {
      // Storage blocked: the notice shows anyway.
    }
  },
  render: () => (
    <div className="h-64 bg-[var(--color-space-deep)]">
      <CookieNotice track={false} />
    </div>
  ),
} satisfies Meta<typeof CookieNotice>;

export default meta;
type Story = StoryObj<typeof meta>;

/** First visit with no stored analytics choice. */
export const FirstVisit: Story = {};
