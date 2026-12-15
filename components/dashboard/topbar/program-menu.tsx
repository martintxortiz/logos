import { Add, ChevronDown } from "@carbon/icons-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const currentProgram = "Starship";
const programs = [
  currentProgram,
  "Artemis",
  "Apollo",
  "Gemini",
  "Space Shuttle",
  "Soyuz",
  "New Glenn",
];

export function ProgramMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${currentProgram} program switcher`}
        render={<Button className="font-normal text-breadcrumb-foreground max-sm:px-1" />}
      >
        {currentProgram}
        <ChevronDown className="size-3" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem>
          <Add className="size-4.5" aria-hidden />
          New Program
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuGroup aria-label="Space programs">
          {programs.map((name) => (
            <DropdownMenuItem
              key={name}
              className="aria-[current=true]:text-foreground"
              aria-current={name === currentProgram ? "true" : undefined}
            >
              {name}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
