import { Github, GitFork, Star } from 'lucide-react';
import { repositoryUrl, useGithubStats } from '@/hooks/useGithubStats';

export function GithubBadge() {
  const stats = useGithubStats();
  return (
    <a
      href={repositoryUrl} target="_blank" rel="noopener noreferrer"
      className="control hidden gap-2 px-2 py-1 sm:flex" title="View on GitHub"
    >
      <Github size={32} />
      {stats && (
        <span className="flex flex-col gap-1 text-[11px] leading-none text-foreground-secondary">
          <span className="flex items-center gap-1"><Star size={14} />{stats.stars}</span>
          <span className="flex items-center gap-1"><GitFork size={14} />{stats.forks}</span>
        </span>
      )}
    </a>
  );
}
