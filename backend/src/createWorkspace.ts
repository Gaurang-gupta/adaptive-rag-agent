import { prisma } from "./db/prisma.js";

async function main() {
    const workspace = await prisma.workspace.create({
        data: {
            name: "Default Workspace"
        }
    });

    console.log(workspace);
}

main()
    .then(async () => {
        await prisma.$disconnect();
    })
    .catch(async (e) => {
        console.error(e);
        await prisma.$disconnect();
        process.exit(1);
    });