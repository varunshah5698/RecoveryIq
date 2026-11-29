import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * Synthetic demo portraits. Every borrower and staff member resolves to a
 * stable photo, so the same person looks the same on every screen.
 */
const WOMEN = ["/avatars/p2.jpg", "/avatars/p4.jpg", "/avatars/p5.jpg", "/avatars/p8.jpg"];
const MEN = ["/avatars/p1.jpg", "/avatars/p3.jpg", "/avatars/p6.jpg", "/avatars/p7.jpg"];

const WOMEN_FIRST_NAMES = new Set([
  "aadhya", "aarti", "aditi", "aishwarya", "akshita", "amrita", "anagha", "ananya", "anjali", "anika",
  "aparna", "archana", "asha", "ashwini", "bhavna", "bhavya", "charu", "chitra", "damini", "deepa",
  "devika", "divya", "diya", "farah", "gauri", "gayatri", "geeta", "harini", "hema", "ira", "isha",
  "jaya", "juhi", "jyoti", "kalpana", "kalyani", "kavita", "kavya", "khushi", "kirti", "komal",
  "kritika", "lakshmi", "lalita", "madhavi", "madhu", "malini", "mansi", "manjula", "maya", "meera",
  "moushumi", "mousumi", "myra", "naina", "namrata", "nandini", "nandita", "navya", "neha", "nidhi",
  "niharika", "nisha", "pallavi", "pari", "parul", "payal", "pooja", "preeti", "priya", "rachna",
  "radhika", "rekha", "rhea", "richa", "riya", "ritu", "rupali", "ruhi", "saanvi", "sakshi", "sana",
  "sandhya", "sangeeta", "sara", "sarita", "shalini", "shilpa", "shobha", "shreya", "shruti", "shweta",
  "simran", "sindhu", "smita", "sneha", "sonal", "sonam", "sonia", "sriya", "sudha", "sujata", "sunita",
  "sushma", "swapna", "swati", "tanya", "tanvi", "tara", "trisha", "uma", "usha", "vaishnavi", "vandana",
  "varsha", "veena", "vidya", "vijaya", "yamini", "yashika", "zoya",
]);

function hash(value: string) {
  let seed = 0;
  for (let i = 0; i < value.length; i += 1) {
    seed = (seed * 31 + value.charCodeAt(i)) >>> 0;
  }
  return seed;
}

export function portraitFor(name: string) {
  const first = name.trim().split(/\s+/)[0]?.toLowerCase() ?? "";
  const pool = WOMEN_FIRST_NAMES.has(first) ? WOMEN : MEN;
  return pool[hash(name) % pool.length];
}

export function Avatar({
  name,
  size = 32,
  className,
  status,
  ring,
}: {
  name: string;
  size?: number;
  className?: string;
  status?: "online" | "idle";
  ring?: boolean;
}) {
  return (
    <span className={cn("relative inline-flex shrink-0", className)} style={{ width: size, height: size }}>
      <span
        className={cn(
          "h-full w-full overflow-hidden rounded-full bg-mist",
          ring && "ring-2 ring-white/70"
        )}
      >
        <Image
          src={portraitFor(name)}
          alt=""
          width={size * 2}
          height={size * 2}
          className="h-full w-full object-cover"
        />
      </span>
      {status ? (
        <span
          aria-hidden
          className={cn(
            "absolute -bottom-0.5 -right-0.5 rounded-full border-2 border-white",
            status === "online" ? "bg-lime-deep" : "bg-line-soft"
          )}
          style={{ width: Math.max(8, Math.round(size * 0.32)), height: Math.max(8, Math.round(size * 0.32)) }}
        />
      ) : null}
    </span>
  );
}
