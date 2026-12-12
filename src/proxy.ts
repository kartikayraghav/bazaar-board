import { clerkMiddleware } from "@clerk/nextjs/server"
import { loginRequired } from "@/lib/site-settings"

export default clerkMiddleware(async (auth, request) => {
  const path = request.nextUrl.pathname
  if (path.startsWith("/sign-in") || path.startsWith("/sign-up") || path.startsWith("/admin")) return
  if (!(await loginRequired())) return
  await auth.protect()
})

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
}
