import { Github, Star } from 'lucide-react';
import { repository, repositoryUrl, useGithubStats } from '@/hooks/useGithubStats';

export function GithubRepoCard() {
  const stats = useGithubStats();
  return (
    <a
      href={repositoryUrl} target="_blank" rel="noopener noreferrer"
      className="control h-9 gap-1.5 px-2" title={repository} aria-label="GitHub"
    >
      <Github size={18} />
      {stats && (
        <span className="flex items-center gap-1 text-xs font-semibold">
          <Star size={14} />{stats.stars}
        </span>
      )}
    </a>
  );
}
