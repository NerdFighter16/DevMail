// import Link from "next/link";

// import { LatestPost } from "@/app/_components/post";
// import { api, HydrateClient } from "@/trpc/server";
import { Button } from "@/components/ui/button"
import LinkAccountButton from "@/components/link-account-button"
import { signIn } from "@/auth"
import LandingHero from "@/components/landing-hero"

export default async function Home() {
  return (
    <LandingHero>
      <form
        action={async () => {
          "use server"
          await signIn("google", { redirectTo: "/mail" })
        }}
        className="w-full"
      >
        <Button 
          type="submit" 
          size="lg" 
          className="w-full text-lg h-14 bg-primary text-primary-foreground hover:bg-primary/90 hover:scale-105 transition-all shadow-xl shadow-primary/30 font-semibold rounded-full px-8"
        >
          Sign In with Google
        </Button>
      </form>
    </LandingHero>
  )
}
