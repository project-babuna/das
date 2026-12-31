import Marketing from "./components/Marketing";
import FreeAssessmentModal from "./components/FreeAssessmentModal";
import ViewerActivity from "./components/ViewerActivity";
import "./globals.css";

const enableLiveTracking = process.env.VERCEL_ENV === "production";
const enableViewerActivity = enableLiveTracking || process.env.NODE_ENV === "development";

export const metadata = {
  metadataBase: new URL("https://www.dreamandscale.com"),
  applicationName: "DreamAndScale",
  openGraph: { siteName: "DreamAndScale", locale: "en_IN", type: "website", images: [{ url: "/og/home.jpg", width: 1200, height: 630, alt: "DreamAndScale — from business dream to scalable company" }] },
  twitter: { card: "summary_large_image", images: ["/og/home.jpg"] },
  title: "DreamAndScale | From Business Dream to Scalable Company",
  description:
    "DreamAndScale helps aspiring founders, working professionals, and business owners understand, learn, build, prove, and grow businesses—with learning, mentorship, and support at each stage.",
  icons: {
    icon: [
      { url: "/ds-favicon-on-dark.png?v=11", sizes: "32x32", type: "image/png", media: "(prefers-color-scheme: dark)" },
      { url: "/ds-favicon-on-light.png?v=11", sizes: "32x32", type: "image/png", media: "(prefers-color-scheme: light)" },
    ],
    apple: [{ url: "/ds-favicon-on-light-180.png", sizes: "180x180", type: "image/png" }],
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <meta name="facebook-domain-verification" content="v8fm3olc3n9wajgyrr1bk4jb1xsr12" />
      </head>
      <body>
        <Marketing enableLiveTracking={enableLiveTracking} />
        {children}
        <ViewerActivity enabled={enableViewerActivity} />
        <FreeAssessmentModal />
      </body>
    </html>
  );
}
