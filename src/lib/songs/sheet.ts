/** What a sheet in front of the studio is about. */
export type Sheet = { is: "version"; song: string } | { is: "backup"; ids?: string[] } | { is: "restore"; file: File };
