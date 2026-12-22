import * as Dialog from "@radix-ui/react-dialog";
import { useState } from "react";

export interface Ticket {
	id: string;
	title: string;
}

export function SearchDialog({ tickets, onOpen }: { tickets: Ticket[]; onOpen: (id: string) => void }) {
	const [query, setQuery] = useState("");
	const results = query ? tickets.filter((t) => t.title.includes(query)) : [];

	return (
		<Dialog.Root>
			<Dialog.Trigger>검색</Dialog.Trigger>
			<Dialog.Portal>
				<Dialog.Content className="search-dialog">
					<Dialog.Title>검색</Dialog.Title>
					<input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="검색어 입력" />
					<ul>
						{results.map((t) => (
							<li key={t.id}>
								<button type="button" onClick={() => onOpen(t.id)}>
									{t.title}
								</button>
							</li>
						))}
					</ul>
				</Dialog.Content>
			</Dialog.Portal>
		</Dialog.Root>
	);
}
