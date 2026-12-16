import { version } from "../index";
import { CodepilerError } from "../errors";
import { bool, parseCli } from "./args";
import { lsCommand } from "./commands/ls";
import { modelsCommand } from "./commands/models";
import { pileCommand } from "./commands/pile";
import { presetsCommand } from "./commands/presets";
import { HELP } from "./help";
import { Io, UsageError } from "./io";

const COMMANDS = {
    pile: pileCommand,
    ls: lsCommand,
    presets: presetsCommand,
    models: modelsCommand
};

/**
 * Runs the command `argv` names and returns its exit code: 0 success, 1 a usage error or a
 * source that can't be read, 2 a --strict check that failed. Writes only through `io`.
 */
export async function run(argv: string[], io: Io): Promise<number> {
    try {
        const parsed = parseCli(argv);
        if (bool(parsed.values, "help")) {
            io.stdout.write(HELP[parsed.command]);
            return 0;
        }
        if (bool(parsed.values, "version")) {
            io.stdout.write(`${version}\n`);
            return 0;
        }
        return await COMMANDS[parsed.command](parsed, io);
    } catch (error) {
        if (error instanceof UsageError) {
            io.stderr.write(
                `codepiler: ${error.message}\nRun "codepiler --help" to see the options.\n`
            );
        } else if (error instanceof CodepilerError) {
            io.stderr.write(`codepiler: ${error.message}\n`);
        } else {
            const message = error instanceof Error ? error.message : String(error);
            io.stderr.write(`Unexpected error: ${message}\n`);
            if (io.env.CODEPILER_DEBUG === "1" && error instanceof Error) {
                io.stderr.write(`${error.stack}\n`);
            }
        }
        return 1;
    }
}
