import useSWR from 'swr';

export const repository = 'LiuGuangHS/EchoFlow-SlideMates';
export const repositoryUrl = 'https://github.com/' + repository;
const cacheDuration = 10 * 60 * 1000;
const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

interface RepoStats {
  stars: number;
  forks: number;
}

function readCache(): RepoStats | undefined {
  try {
    const raw = localStorage.getItem('github_repo_stats');
    const savedAt = Number(localStorage.getItem('github_repo_stats_time'));
    if (raw && Date.now() - savedAt < cacheDuration) {
      const stats = JSON.parse(raw);
      if (typeof stats?.stars === 'number') return stats;
    }
    const previous = JSON.parse(localStorage.getItem('github-stats-cache-v2') || 'null');
    if (typeof previous?.data?.stars === 'number' && Date.now() - previous.timestamp < 3600000) {
      return previous.data;
    }
  } catch {
    // Read-only storage and malformed caches both fall back to the repository API.
  }
}

async function fetchStats() {
  const cached = readCache();
  if (cached) return cached;

  const response = await fetch('https://api.github.com/repos/' + repository);
  if (!response.ok) return null;
  const { stargazers_count: stars, forks_count: forks } = await response.json();
  if (typeof stars !== 'number') return null;
  const stats: RepoStats = { stars, forks: typeof forks === 'number' ? forks : 0 };
  try {
    localStorage.setItem('github_repo_stats', JSON.stringify(stats));
    localStorage.setItem('github_repo_stats_time', String(Date.now()));
  } catch {
    // SWR still shares the result for the current session.
  }
  return stats;
}

export function useGithubStats() {
  const { data } = useSWR(repository, fetchStats, {
    dedupingInterval: cacheDuration, revalidateOnFocus: false, shouldRetryOnError: false,
  });
  if (!data) return null;
  return { stars: compact.format(data.stars), forks: compact.format(data.forks || 0) };
}
