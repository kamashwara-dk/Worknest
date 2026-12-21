import { QueryClient, type InvalidateOptions, type InvalidateQueryFilters, type QueryKey } from '@tanstack/react-query';

/**
 * Invalidating does not restart a request that is still on its first load, or whose screen
 * has closed. Its answer predates the change but would count as fresh, hiding what was just
 * saved. Those queries are invalidated again once that request ends.
 */
export class AppQueryClient extends QueryClient {
  invalidateQueries<TKey extends QueryKey = QueryKey>(
    filters?: InvalidateQueryFilters<TKey>, options?: InvalidateOptions,
  ): Promise<void> {
    const outdated = this.getQueryCache().findAll(filters).filter((q) =>
      q.state.fetchStatus !== 'idle' && (q.state.data === undefined || !q.isActive()));

    for (const query of outdated) {
      // The timeout lets the query store the old answer first.
      const again = () => setTimeout(() =>
        void super.invalidateQueries({ queryKey: query.queryKey, exact: true }), 0);
      query.promise?.then(again, again);
    }
    return super.invalidateQueries(filters, options);
  }
}
