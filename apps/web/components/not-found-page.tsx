import { Link } from "@tanstack/react-router";
import { useTitle } from "react-use";

const NotFoundPage: React.FC = () => {
    useTitle("arthistory");

    return (
        <main>
            <h1>Page not found</h1>
            <Link to="/">Return home</Link>
        </main>
    );
};

export { NotFoundPage };
