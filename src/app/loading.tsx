import { Loader2 } from 'lucide-react';

const PokeballIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <g>
        <path d="M12 2a10 10 0 0 0-10 10h20a10 10 0 0 0-10-10z" fill={'#dc2626'} stroke={'#1f2937'} />
        <path d="M12 22a10 10 0 0 1-10-10h20a10 10 0 0 1-10 10z" fill={'white'} stroke={'#1f2937'} />
        <line x1="2" y1="12" x2="22" y2="12" stroke={'#1f2937'} />
        <circle cx="12" cy="12" r="3" fill={'white'} stroke={'#1f2937'} />
      </g>
    </svg>
  );


export default function Loading() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gray-900 text-white">
      <div className="flex flex-col items-center gap-4">
        <PokeballIcon className="h-24 w-24 animate-spin" />
        <h1 className="text-2xl font-semibold animate-pulse">Loading...</h1>
      </div>
    </div>
  );
}
