"use client";

export function CatalogSkeleton() {
  return (
    <div className="space-y-10 animate-pulse">
      <div>
        <div className="h-7 w-56 bg-orange-100 rounded-lg mb-2" />
        <div className="h-4 w-40 bg-gray-200 rounded mb-5" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="bg-white rounded-2xl border overflow-hidden"
            >
              <div className="h-40 bg-orange-100/70" />
              <div className="p-4 space-y-3">
                <div className="h-4 w-3/4 bg-gray-200 rounded" />
                <div className="h-3 w-1/2 bg-gray-100 rounded" />
                <div className="flex justify-between items-center pt-2">
                  <div className="h-5 w-14 bg-gray-200 rounded" />
                  <div className="h-8 w-20 bg-orange-100 rounded-xl" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function MenuSkeleton() {
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 animate-pulse">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="bg-white rounded-2xl border overflow-hidden">
          <div className="h-44 bg-orange-100/70" />
          <div className="p-5 space-y-3">
            <div className="h-5 w-2/3 bg-gray-200 rounded" />
            <div className="h-3 w-1/2 bg-gray-100 rounded" />
            <div className="flex justify-between items-center pt-3">
              <div className="h-6 w-16 bg-gray-200 rounded" />
              <div className="h-9 w-24 bg-orange-100 rounded-xl" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
