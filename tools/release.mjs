// npm run release: builds the page here and publishes it on GitHub Pages, as one commit on the branch gh-pages.
// Built on this machine because its PurrNet sign-in registers the build: rooms take no build their project doesn't know.
import { execFileSync, spawnSync } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";

const git = (args, env = {}) => execFileSync("git", args, { encoding: "utf8", env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "inherit"] }).trim();
const stop = (why) => { console.error(why); process.exit(1); };

if (git(["status", "--porcelain"])) stop("Commit your changes first: a release is the build of a commit.");
git(["fetch", "--quiet", "origin"]);
const source = git(["rev-parse", "HEAD"]);
if (source !== git(["rev-parse", "origin/main"])) stop("Push to main first, and release from there.");

const build = spawnSync("npm", ["run", "build"], { encoding: "utf8" });
const said = build.stdout + build.stderr;
console.log(said);
if (build.status !== 0) stop("The build failed.");
if (/isn't registered|has no PurrNet project/.test(said)) stop("Not released: PurrNet doesn't know this build, so it couldn't open rooms. The README says how to sign in.");

// The files of dist as a commit, made beside the checkout, which stays as it is
writeFileSync("dist/.nojekyll", "");
const index = { GIT_INDEX_FILE: `${git(["rev-parse", "--absolute-git-dir"])}/release-index` };
rmSync(index.GIT_INDEX_FILE, { force: true });
git(["--work-tree=dist", "add", "--all", "--force", "."], index);
const tree = git(["write-tree"], index);
rmSync(index.GIT_INDEX_FILE, { force: true });
const last = git(["ls-remote", "origin", "refs/heads/gh-pages"]).split("\t")[0];
const commit = git(["commit-tree", tree, ...(last ? ["-p", last] : []), "-m", `Publish the build of ${source.slice(0, 7)}`]);
git(["push", "origin", `${commit}:refs/heads/gh-pages`]);
console.log("Released. In a minute or two: https://michiruf-vibecoding.github.io/stick-together/");
