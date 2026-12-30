const test = require('node:test');
const assert = require('node:assert/strict');

const { fetchGitHubReleases } = require('./github-release-client');
const { isVersionGreater, normalizeReleaseVersion, selectLatestDesktopRelease } = require('./update-policy');

test('live upstream releases contain newer DMGs but are separate from SlideMates', { timeout: 20000 }, async () => {
  const releases = await fetchGitHubReleases(
    'Anionex',
    'banana-slides',
    {
      token: process.env.GITHUB_TOKEN || '',
      userAgent: 'EchoFlow-SlideMates-update-check-integration-test',
    },
  );

  assert.ok(Array.isArray(releases));
  const upstreamDmg = releases.find((release) =>
    !release.draft &&
    isVersionGreater(normalizeReleaseVersion(release.tag_name), '0.9.0-rc.3') &&
    release.assets.some((asset) => /^BananaSlides-.*mac-arm64.*\.dmg$/i.test(asset.name))
  );
  assert.ok(upstreamDmg, 'expected a macOS arm64 desktop release newer than rc.3');
  assert.equal(selectLatestDesktopRelease(releases, '0.9.0-rc.3', 'darwin', 'arm64'), null);
});
